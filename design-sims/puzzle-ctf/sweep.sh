#!/bin/bash
# usage: sweep.sh mode n  "<set args>" ...   prints strat win rates + draw + med len
mode=$1; n=$2; shift 2
for a in "$@"; do node sim.mjs --mode $mode --n $n --json $a | python -c "
import json,sys;d=json.load(sys.stdin);s=d['stratWinRate'];v=[s[k] for k in s if k!='hoard']
print('$a'.ljust(70),' '.join(f'{k[:4]}={s[k]:.2f}' for k in sorted(s)),'spread=%.2f'%(max(v)-min(v)),'draw',d['drawRate'],'med',d['lenSec']['med'],'comeb',d['comebackRate'])"; done
