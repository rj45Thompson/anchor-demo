#!/bin/bash
# interleaved A/B, live fights: ?nomerge (before) vs default (after); N rounds; prints per-run view/comp/calls and the medians   tree_ab.sh OUTTAG N [QUERY_B]
cd "$(dirname "$0")/../../.."
TAG=$1; N=${2:-5}; QB=${3:-}; OUT=void-titan/polish/out/tree
for i in $(seq 1 $N); do
  py void-titan/polish/tools/tree_probe.py $OUT/${TAG}_before_$i.json --frames 300 --quiet $EXTRA --query "${BQ:-?nomerge}" >/dev/null 2>&1
  py void-titan/polish/tools/tree_probe.py $OUT/${TAG}_after_$i.json --frames 300 --quiet $EXTRA --query "$QB" >/dev/null 2>&1
done
py - <<P
import json,statistics as st
for side in ("before","after"):
    rows=[json.load(open(f"$OUT/${TAG}_{side}_{i}.json"))["A"] for i in range(1,$N+1)]
    for k in ("view","comp","calls","frame","live"):
        v=[r[k]["med"] for r in rows]; print(side,k,"runs",v,"median",st.median(v))
P
