"""Pareto front and ms-per-hour order over polish/opt_tree.json solutions.  py void-titan/polish/tools/tree_pareto.py
Objectives: ms saved (more), hours (fewer), look risk 0-3 (lower), online risk 0-3 (lower). A solution is on the front when no other is at least as good on all four and better on one."""
import json
from pathlib import Path
T = json.loads((Path(__file__).resolve().parents[1] / "opt_tree.json").read_text())
S = [s for s in T["solutions"] if s["ms"] > 0]
def dom(a, b):   # a dominates b
    ge = a["ms"] >= b["ms"] and a["hours"] <= b["hours"] and a["look"] <= b["look"] and a["online"] <= b["online"]
    gt = a["ms"] > b["ms"] or a["hours"] < b["hours"] or a["look"] < b["look"] or a["online"] < b["online"]
    return ge and gt
front = [s for s in S if not any(dom(o, s) for o in S if o is not s)]
print("| id | what | ms | h | look | online | ms/h | status | front |\n|---|---|---|---|---|---|---|---|---|")
for s in sorted(S, key=lambda s: -s["ms"] / s["hours"]):
    print(f"| {s['id']} | {s['text'][:70]} | {s['ms']} | {s['hours']} | {s['look']} | {s['online']} | {s['ms']/s['hours']:.2f} | {s['status'][:34]} | {'YES' if s in front else 'dominated by ' + ','.join(o['id'] for o in S if dom(o, s))} |")
