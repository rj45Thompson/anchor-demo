#!/usr/bin/env python3
"""An agent that reads a job posting and produces a structured application verdict.

    python3 tools/apply_agent.py --url https://boards-api.greenhouse.io/v1/boards/scopely/jobs/5347405008
    python3 tools/apply_agent.py --board scopely --jid 5347405008 --task hard
    python3 tools/apply_agent.py --board anthropic --jid 5198108008 --provider glm-flash

The model is asked for strict JSON and the result is validated against a schema
before it counts, so a malformed answer is a measurable failure rather than a
crash. That validity rate is one of the stats the benchmark reports.

Providers come from agent_router, so the same agent runs on GLM-Flash, GLM-4.6
or the local Llama without changing anything here. Routing and fallback are the
router's job; judging a posting is this file's job.
"""
from __future__ import annotations

import argparse
import html
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from agent_router import Fault, build_providers, route  # noqa: E402

CANDIDATE = """\
R.J. Thompson. 30 years shipping software, about 13 of them in games.
Shipped the dialog and narrative system for Dragon Age: The Veilguard at BioWare.
Four years on EA's Frostbite editor: Editor Frameworks, Cinematics, Schematics, Lighting Workflows.
Company of Heroes 3 at Relic: optimized a C++ port for up to 7% more performance.
Eden Industries: Nintendo Switch low-level networking and real-time voice chat; Call of Duty live ops.
Finger Food Studios: led the team on Skylanders and Star Wars BB-8; shipped Skylanders Imaginators at 30fps on low-end mobile.
Microsoft Big Park: led the team building real-time Lua UI for Xbox One NFL, ESPN and UFC.
Novadaq: lead developer on a regulated surgical imaging product.
Two years of independent applied ML: BossBench v1 adversarial NLP benchmark on Zenodo; a verification
wrapper scoring 91/100 end to end against 0/100 ablated at 61 ms; ARC3, a 66.4M-fact symbolic knowledge
engine with no neural weights; WarShip, 8,124 reasoning traces on Hugging Face. Competes on Kaggle's
Generalist Gaming Agent challenge and ARC-AGI-3.
Languages: C++ (since 1996), C#, Python, Lua, JavaScript, SQL. Engines: Frostbite, Unity, Essence, Havok.
Has NOT shipped a title on Unreal. Has NOT owned a shipped open-world navigation stack.
Canadian citizen in Alberta. No US work authorization. Open to remote, relocation or contract.
Resume variants available: GameplayAI, MLResearch, Engineer, Lead.
"""

SCHEMA_HINT = """\
{"fit": <integer 0-10>,
 "resume_variant": "GameplayAI" | "MLResearch" | "Engineer" | "Lead",
 "reasons": [<up to 3 short strings, each citing something in the posting>],
 "blockers": [<short strings for requirements he does not meet, [] if none>],
 "opening": "<two sentences he could send, plain and specific, no em dashes>"}"""

SYSTEM = (
    "You screen job postings for one candidate. Answer with one JSON object and nothing else: "
    "no prose before or after, no markdown fence. Be strict about fit: a posting that needs "
    "something he has not done is a blocker, not a reason. Never invent experience he lacks."
)


def fetch_posting(board: str, jid: str) -> dict:
    url = f"https://boards-api.greenhouse.io/v1/boards/{board}/jobs/{jid}"
    req = urllib.request.Request(url, headers={"Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            d = json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        sys.exit(f"HTTP {e.code} fetching {url}")
    except urllib.error.URLError as e:
        sys.exit(f"could not reach {url}: {e.reason}")
    body = re.sub(r"<[^>]+>", " ", d.get("content", "") or "")
    body = re.sub(r"\s+", " ", html.unescape(body)).strip()
    return {
        "company": board,
        "title": d.get("title", ""),
        "location": (d.get("location") or {}).get("name", ""),
        "url": d.get("absolute_url", url),
        "body": body,
    }


def extract_json(text: str) -> dict | None:
    """Models wrap JSON in prose or fences. Take the first balanced object."""
    text = re.sub(r"^\s*```(?:json)?|```\s*$", "", text.strip(), flags=re.M)
    start = text.find("{")
    if start < 0:
        return None
    depth, instr, esc = 0, False, False
    for i, ch in enumerate(text[start:], start):
        if instr:
            if esc:
                esc = False
            elif ch == "\\":
                esc = True
            elif ch == '"':
                instr = False
            continue
        if ch == '"':
            instr = True
        elif ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                try:
                    return json.loads(text[start:i + 1])
                except json.JSONDecodeError:
                    return None
    return None


VARIANTS = {"GameplayAI", "MLResearch", "Engineer", "Lead"}


def valid(v: object) -> bool:
    if not isinstance(v, dict):
        return False
    if not isinstance(v.get("fit"), int) or not 0 <= v["fit"] <= 10:
        return False
    if v.get("resume_variant") not in VARIANTS:
        return False
    for k in ("reasons", "blockers"):
        if not isinstance(v.get(k), list) or not all(isinstance(x, str) for x in v[k]):
            return False
    return isinstance(v.get("opening"), str) and len(v["opening"]) > 20


def judge(posting: dict, task: str = "default", providers=None,
          trace: str | None = None, body_chars: int = 5000) -> tuple[dict, list, float]:
    prompt = (
        f"CANDIDATE\n{CANDIDATE}\n"
        f"POSTING\ncompany: {posting['company']}\ntitle: {posting['title']}\n"
        f"location: {posting['location']}\n\n{posting['body'][:body_chars]}\n\n"
        f"Reply with exactly this shape:\n{SCHEMA_HINT}"
    )
    messages = [{"role": "system", "content": SYSTEM}, {"role": "user", "content": prompt}]
    t0 = time.time()
    text, attempts = route(
        messages, task=task, providers=providers,
        validator=lambda t: valid(extract_json(t) or {}),
        opts={"max_tokens": 900, "temperature": 0.2, "timeout": 600},
        trace_path=trace,
    )
    return extract_json(text) or {}, attempts, time.time() - t0


def main() -> int:
    p = argparse.ArgumentParser(description="Judge a posting for one candidate.")
    p.add_argument("--board")
    p.add_argument("--jid")
    p.add_argument("--task", default="default")
    p.add_argument("--provider", help="force one provider instead of the policy order")
    p.add_argument("--trace", default=None)
    a = p.parse_args()
    if not (a.board and a.jid):
        p.error("give --board and --jid")

    posting = fetch_posting(a.board, a.jid)
    providers = build_providers()
    if a.provider:
        if a.provider not in providers:
            p.error(f"unknown provider {a.provider}; have {sorted(providers)}")
        providers = {a.provider: providers[a.provider]}
        from agent_router import POLICIES
        POLICIES[a.task] = [a.provider]

    print(f"{posting['company']} / {posting['title']} ({posting['location']})")
    print(f"{posting['url']}\nposting body: {len(posting['body'])} chars\n")
    try:
        verdict, attempts, secs = judge(posting, a.task, providers, a.trace)
    except Fault as e:
        print(f"no provider produced a valid verdict: {e}", file=sys.stderr)
        return 1
    print(json.dumps(verdict, indent=2, ensure_ascii=False))
    chain = " -> ".join(f"{x.provider}{'' if x.ok else ' (failed)'}" for x in attempts)
    print(f"\n[{secs:.1f}s via {chain}]", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
