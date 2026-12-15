# Cosmic Champion holds a star staff: nothing the player reads may call his weapon a mace (internal ids like maceslam may)
import re, sys, json, pathlib
R = pathlib.Path(__file__).resolve().parents[3]; bad = []
def walk(v):
    if isinstance(v, str):
        if re.search(r'\bmace\b', v, re.I): bad.append('story.json: ' + v)
    elif isinstance(v, (list, dict)):
        for x in (v.values() if isinstance(v, dict) else v): walk(x)
walk(json.loads((R / 'story.json').read_text(encoding='utf-8')))
for f in ('sim.js', 'feel.js', 'index.html'):
    for i, l in enumerate((R / f).read_text(encoding='utf-8').splitlines(), 1):
        if l.lstrip().startswith('//'): continue
        if re.search(r'Mace Slam|MACE SLAM|the mace', l.split('//')[0] if f == 'feel.js' else l): bad.append(f'{f}:{i}')
if "tell(S,'STAR SLAM'" not in (R / 'sim.js').read_text(encoding='utf-8') or "'STAR SLAM':" not in (R / 'feel.js').read_text(encoding='utf-8'): bad.append('STAR SLAM call-out or its order missing')
print('FAIL ' + ' | '.join(bad) if bad else 'ok   the Champion fights with a staff in every text'); sys.exit(1 if bad else 0)
