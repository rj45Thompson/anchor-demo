# usage: record.py <done-row-prefix-to-remove> <DONE line> <TICK LOG line> [new NEXT rows...]
import re, sys
p = 'D:/code/anchor-demo-loop-dday/dday/POLISH.md'
s = open(p, encoding='utf-8').read()
a, b = s.split('## NEXT\n\n', 1); n, rest = b.split('\n\n## WAITING ON RJ', 1)
rows = [re.sub(r'^\d+\. ', '', r) for r in n.split('\n') if r.strip()]
kept = [r for r in rows if not r.startswith(sys.argv[1])]
assert len(kept) == len(rows) - 1, 'the row was not found once'
kept += sys.argv[4:]
s = a + '## NEXT\n\n' + '\n'.join(f'{i+1}. {r}' for i, r in enumerate(kept)) + '\n\n## WAITING ON RJ' + rest
s = s.replace('\n## TICK LOG', f'- {sys.argv[2]}\n\n## TICK LOG', 1)
s = s.replace('\n## MESHY CREDITS', f'- {sys.argv[3]}\n\n## MESHY CREDITS', 1)
s = re.sub(r'(- Slice[^\n]*|- [^\n]*)\n\n- ', r'\1\n- ', s)
open(p, 'w', encoding='utf-8').write(s)
