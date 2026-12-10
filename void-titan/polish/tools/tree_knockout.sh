#!/bin/bash
# knockout experiments: hide one group at a time in the frozen fight, measure the frame (ground truth for "what is this group's whole cost")
cd "$(dirname "$0")/../../.."
OUT=void-titan/polish/out/tree
i=0
for g in "NONE" "NONE2" "stage deco" "arena set" "platforms" "hero/mob markers" "sprites" "stars" "gore decals" "characters" "boss"; do
  i=$((i+1)); py void-titan/polish/tools/tree_probe.py $OUT/ko_$i.json --frames 300 --freeze --quietfx --quiet --hide "fx batches" --hide "view particles" --hide "$g" >/dev/null 2>&1
  py -c "import json;r=json.load(open('$OUT/ko_$i.json'));print('$g',r.get('hidden'),{k:r['A'][k]['med'] for k in ('view','comp','calls')})"
done
py void-titan/polish/tools/tree_probe.py $OUT/ko_noshadow.json --frames 300 --freeze --quietfx --quiet --hide "fx batches" --hide "view particles" --noshadow >/dev/null 2>&1
py -c "import json;r=json.load(open('$OUT/ko_noshadow.json'));print('noshadow',{k:r['A'][k]['med'] for k in ('view','comp','calls')})"
