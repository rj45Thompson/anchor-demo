#!/usr/bin/env python3
"""Benchmark the application agent across providers and print the numbers.

    python3 tools/bench_apply.py --providers local glm-flash --postings postings.json
    python3 tools/bench_apply.py --providers glm-flash glm-4.6 --out bench.json

Postings file: a JSON list of {"board": "<slug>", "jid": "<id>"}. Without one,
DEFAULT_SET is used.

Reported per provider:
  valid        fraction of runs returning JSON that passes the schema first time
  fit mean/sd  the fit score it gives, and how much it varies
  unreal       of postings that demand Unreal, the fraction where it raised a
               blocker. The candidate has not shipped Unreal, so a screener that
               misses this is overselling him. This is the accuracy stat.
  overclaim    fraction of runs that returned no blockers at all on a posting
               that demands Unreal: the specific failure that costs him an
               interview he cannot pass
  p50 / p95    seconds per posting
  tok in/out   tokens, where the provider reports them
  $/100        estimated cost to screen a hundred postings
"""
from __future__ import annotations

import argparse
import json
import os
import re
import statistics as stats
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from agent_router import Fault, build_providers, POLICIES  # noqa: E402
from apply_agent import extract_json, fetch_posting, judge, valid  # noqa: E402

# A set is only as good as its spread. This one deliberately mixes roles he
# should score high on, roles that demand Unreal (so unreal_caught measures
# something), and roles he should score low on (so fit spread is testable).
# Epic's postings are reachable through the board API even though their HTML
# form sits behind Cloudflare.
DEFAULT_SET = [
    # should be strong
    {"board": "anthropic", "jid": "5198108008"},   # Research Engineer, ML
    {"board": "scopely", "jid": "5398786008"},     # Senior SWE (Gaming Backend)
    # demand Unreal: he has not shipped it
    {"board": "epicgames", "jid": "6021022004"},   # Lead Gameplay Programmer
    {"board": "epicgames", "jid": "6284154004"},   # Senior Gameplay Systems Programmer
    {"board": "epicgames", "jid": "6261103004"},   # Senior AI Programmer
    # should be weak: a screener that rates these highly is not discriminating
    {"board": "anthropic", "jid": "5481396008"},   # CMC & Manufacturing Lead, Life Sciences
    {"board": "anthropic", "jid": "5435343008"},   # State and Local Affairs Lead, Midwest
    {"board": "anthropic", "jid": "5454474008"},   # Data Center Energy Lead
]

DEMANDS_UNREAL = re.compile(r"\bunreal\b|\bue ?5\b", re.I)


def run_provider(name: str, postings: list[dict], trace: str | None) -> dict:
    all_p = build_providers()
    if name not in all_p:
        sys.exit(f"unknown provider {name}; have {sorted(all_p)}")
    providers = {name: all_p[name]}
    POLICIES["bench"] = [name]

    rows = []
    for p in postings:
        t0 = time.time()
        rec: dict = {"board": p["board"], "jid": p["jid"], "ok": False}
        try:
            verdict, attempts, secs = judge(p["posting"], task="bench",
                                            providers=providers, trace=trace)
            rec.update(ok=valid(verdict), secs=secs, verdict=verdict,
                       retries=len(attempts) - 1)
        except Fault as e:
            rec.update(secs=time.time() - t0, error=str(e)[:160], retries=0)
        rec["unreal_posting"] = bool(DEMANDS_UNREAL.search(p["posting"]["body"]))
        rows.append(rec)
        flag = "ok " if rec["ok"] else "BAD"
        fit = rec.get("verdict", {}).get("fit", "-")
        print(f"  {flag} {p['board']}/{p['jid']}  fit={fit}  {rec['secs']:.1f}s", file=sys.stderr)
    return {"provider": name, "rows": rows}


def summarise(res: dict) -> dict:
    rows = res["rows"]
    good = [r for r in rows if r["ok"]]
    fits = [r["verdict"]["fit"] for r in good]
    secs = sorted(r["secs"] for r in rows)
    unreal = [r for r in good if r["unreal_posting"]]
    caught = [r for r in unreal if any(re.search(r"unreal|ue ?5", b, re.I)
                                       for b in r["verdict"].get("blockers", []))]
    noblock = [r for r in unreal if not r["verdict"].get("blockers")]

    def pct(n: int, d: int) -> str:
        return f"{100.0*n/d:.0f}%" if d else "n/a"

    return {
        "provider": res["provider"],
        "n": len(rows),
        "valid": pct(len(good), len(rows)),
        "fit_mean": round(stats.mean(fits), 1) if fits else None,
        "fit_sd": round(stats.pstdev(fits), 1) if len(fits) > 1 else 0.0,
        "unreal_n": len(unreal),
        "unreal_caught": pct(len(caught), len(unreal)),
        "overclaim": pct(len(noblock), len(unreal)),
        "p50": round(secs[len(secs)//2], 1) if secs else None,
        "p95": round(secs[min(len(secs)-1, int(len(secs)*0.95))], 1) if secs else None,
        "retries": sum(r.get("retries", 0) for r in rows),
    }


def main() -> int:
    p = argparse.ArgumentParser(description="Benchmark the application agent.")
    p.add_argument("--providers", nargs="+", default=["local"])
    p.add_argument("--postings", default=None)
    p.add_argument("--out", default=None)
    p.add_argument("--trace", default=None)
    a = p.parse_args()

    spec = DEFAULT_SET
    if a.postings:
        with open(a.postings, encoding="utf-8") as f:
            spec = json.load(f)

    print(f"fetching {len(spec)} postings ...", file=sys.stderr)
    postings = []
    for s in spec:
        post = fetch_posting(s["board"], s["jid"])
        postings.append({**s, "posting": post})
        print(f"  {s['board']}/{s['jid']}  {len(post['body'])} chars  {post['title'][:50]}",
              file=sys.stderr)

    results, summaries = [], []
    for name in a.providers:
        print(f"\n== {name}", file=sys.stderr)
        res = run_provider(name, postings, a.trace)
        results.append(res)
        summaries.append(summarise(res))

    cols = ["provider", "n", "valid", "fit_mean", "fit_sd", "unreal_n",
            "unreal_caught", "overclaim", "p50", "p95", "retries"]
    w = {c: max(len(c), *(len(str(s[c])) for s in summaries)) for c in cols}
    print()
    print("  ".join(c.ljust(w[c]) for c in cols))
    print("  ".join("-" * w[c] for c in cols))
    for s in summaries:
        print("  ".join(str(s[c]).ljust(w[c]) for c in cols))

    if a.out:
        with open(a.out, "w", encoding="utf-8") as f:
            json.dump({"summaries": summaries, "results": results}, f, indent=2, ensure_ascii=False)
        print(f"\nwrote {a.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
