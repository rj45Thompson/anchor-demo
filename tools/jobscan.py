#!/usr/bin/env python3
"""Scan public ATS job boards for roles worth applying to, and rank them.

    python3 tools/jobscan.py                      # scan everything, print matches
    python3 tools/jobscan.py --json out.json      # also write structured output
    python3 tools/jobscan.py --all                # include non-matching roles
    python3 tools/jobscan.py --boards greenhouse  # one vendor only

Greenhouse, Lever and Ashby publish every open posting as plain JSON with no
login, no captcha and no rate limit worth worrying about. That makes discovery
fully automatable, which is the half of a job hunt that actually benefits from
automation: a human still has to decide, but nobody should be reading boards by
hand to find out there is nothing new.

Boards are listed in BOARDS below. A slug that 404s is reported, not fatal, so
the list can be extended by guessing and then kept where it resolves.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import urllib.error
import urllib.request
from dataclasses import dataclass, asdict

TIMEOUT = 30

# vendor -> list of board slugs
BOARDS: dict[str, list[str]] = {
    "greenhouse": [
        "wizardsofthecoast", "discord", "unity", "roblox", "epicgames",
        "scopely", "behaviourinteractive", "cohere", "anthropic",
    ],
    "lever": [
        "kinaxis", "faire", "clio", "jane", "voiceflow", "cohere",
    ],
    "ashby": [
        "ramp", "linear", "vercel", "replit", "sierra", "perplexity",
    ],
}

# Scoring. Positive terms are what R.J. has actually shipped; negative terms
# knock out roles that match on a keyword but are not his job.
POSITIVE = {
    r"\bgameplay\b": 5, r"\bgame\b": 3, r"\bengine\b": 4, r"\bgraphics\b": 3,
    r"\bc\+\+\b": 5, r"\bunreal\b": 2, r"\bunity\b": 4, r"\btools?\b": 2,
    r"\bgame ?ai\b": 6, r"\bai\b": 2, r"\bmachine learning\b": 3, r"\bml\b": 2,
    r"\bnlp\b": 3, r"\bresearch\b": 2, r"\bsenior\b": 2, r"\bstaff\b": 2,
    r"\bprincipal\b": 2, r"\blead\b": 2, r"\bperformance\b": 2,
    r"\boptimi[sz]ation\b": 3, r"\bruntime\b": 2, r"\bsimulation\b": 3,
    r"\bcinematics?\b": 4, r"\banimation\b": 2, r"\bnetworking\b": 3,
}
NEGATIVE = {
    r"\bintern\b": -20, r"\bnew grad\b": -20, r"\bsales\b": -15,
    r"\brecruit": -15, r"\bmarketing\b": -15, r"\baccount (executive|manager)\b": -15,
    r"\bcustomer success\b": -15, r"\bdesigner\b": -6, r"\bartist\b": -8,
    r"\bqa\b": -4, r"\bmanager\b": -3, r"\bdirector\b": -5,
}
GOOD_LOCATION = re.compile(
    r"remote|canada|vancouver|toronto|montr|edmonton|calgary|ottawa|british columbia|alberta",
    re.I,
)
# Places he cannot take a job in. Without this a strong title in Bangalore or
# Tokyo outscores a mediocre one in Vancouver, which is how time gets wasted.
BAD_LOCATION = re.compile(
    r"\b(india|bangalore|bengaluru|hyderabad|pune|gurgaon|noida|china|shanghai|beijing|"
    r"shenzhen|japan|tokyo|korea|seoul|singapore|philippines|manila|vietnam|hanoi|"
    r"brazil|s[aã]o paulo|mexico|guadalajara|poland|warsaw|krak|wroc|romania|bucharest|"
    r"ukraine|kyiv|israel|tel aviv|australia|sydney|melbourne|new zealand|auckland|"
    r"germany|berlin|munich|france|paris|spain|madrid|barcelona|portugal|lisbon|"
    r"netherlands|amsterdam|sweden|stockholm|ireland|dublin|united kingdom|\buk\b|london)\b",
    re.I,
)


@dataclass
class Job:
    company: str
    vendor: str
    title: str
    location: str
    url: str
    score: int = 0
    remote_or_canada: bool = False


def _get(url: str) -> dict | list | None:
    req = urllib.request.Request(url, headers={"Accept": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
            return json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        print(f"  {e.code} {url}", file=sys.stderr)
    except urllib.error.URLError as e:
        print(f"  unreachable {url}: {e.reason}", file=sys.stderr)
    except json.JSONDecodeError:
        print(f"  not json {url}", file=sys.stderr)
    return None


def fetch_greenhouse(slug: str) -> list[Job]:
    d = _get(f"https://boards-api.greenhouse.io/v1/boards/{slug}/jobs?content=false")
    if not isinstance(d, dict):
        return []
    out = []
    for j in d.get("jobs", []):
        out.append(Job(slug, "greenhouse", j.get("title", ""),
                       (j.get("location") or {}).get("name", "") or "",
                       j.get("absolute_url", "")))
    return out


def fetch_lever(slug: str) -> list[Job]:
    d = _get(f"https://api.lever.co/v0/postings/{slug}?mode=json")
    if not isinstance(d, list):
        return []
    out = []
    for j in d:
        cats = j.get("categories") or {}
        out.append(Job(slug, "lever", j.get("text", ""),
                       cats.get("location", "") or "", j.get("hostedUrl", "")))
    return out


def fetch_ashby(slug: str) -> list[Job]:
    d = _get(f"https://api.ashbyhq.com/posting-api/job-board/{slug}")
    if not isinstance(d, dict):
        return []
    out = []
    for j in d.get("jobs", []):
        out.append(Job(slug, "ashby", j.get("title", ""),
                       j.get("location", "") or "", j.get("jobUrl", "")))
    return out


FETCHERS = {"greenhouse": fetch_greenhouse, "lever": fetch_lever, "ashby": fetch_ashby}


def score(job: Job) -> Job:
    hay = f"{job.title} {job.location}".lower()
    s = 0
    for pat, w in POSITIVE.items():
        if re.search(pat, hay):
            s += w
    for pat, w in NEGATIVE.items():
        if re.search(pat, hay):
            s += w
    loc = job.location or ""
    job.remote_or_canada = bool(GOOD_LOCATION.search(loc))
    if job.remote_or_canada:
        s += 4
    elif BAD_LOCATION.search(loc):
        # Not a near miss. He cannot take it, so it should not reach the list.
        s -= 12
    job.score = s
    return job


def main() -> int:
    p = argparse.ArgumentParser(description="Scan public ATS boards for matching roles.")
    p.add_argument("--boards", nargs="*", default=sorted(BOARDS), choices=sorted(BOARDS))
    p.add_argument("--min-score", type=int, default=8)
    p.add_argument("--all", action="store_true", help="print every role, not just matches")
    p.add_argument("--json", dest="json_out", default=None)
    p.add_argument("--limit", type=int, default=40)
    args = p.parse_args()

    jobs: list[Job] = []
    for vendor in args.boards:
        for slug in BOARDS[vendor]:
            print(f"{vendor}/{slug} ...", file=sys.stderr)
            got = FETCHERS[vendor](slug)
            print(f"  {len(got)} postings", file=sys.stderr)
            jobs.extend(got)

    scored = sorted((score(j) for j in jobs), key=lambda j: -j.score)
    shown = scored if args.all else [j for j in scored if j.score >= args.min_score]

    print(f"\n{len(jobs)} postings across {len(args.boards)} vendors; "
          f"{len(shown)} at or above score {args.min_score}\n")
    for j in shown[: args.limit]:
        flag = "CA/remote" if j.remote_or_canada else "         "
        print(f"{j.score:4d}  {flag}  {j.company:22s} {j.title[:58]:58s}")
        print(f"                 {j.url}")

    if args.json_out:
        with open(args.json_out, "w", encoding="utf-8") as f:
            json.dump([asdict(j) for j in scored], f, indent=2)
        print(f"\nwrote {args.json_out} ({len(scored)} postings)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
