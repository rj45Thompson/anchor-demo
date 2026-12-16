# Every machine that opens a lesson opens a whole one: the five parts in order, a way to the real demo, links that exist, and its own play
# script beside this file. Static, no browser, under a second.   py -3 school/tests/lessons.py
import pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parents[2]
bad = []
def ok(c, m):
    print(('ok   ' if c else 'FAIL ') + m)
    if not c: bad.append(m)
ids = re.findall(r"url: '\.\./school/lessons/([a-z0-9]+)/'", (ROOT / 'arcade/school.js').read_text(encoding='utf-8'))
made = sorted(p.parent.name for p in (ROOT / 'school/lessons').glob('*/index.html'))
ok(sorted(ids) == made, f'every lesson page is opened by a machine and every lesson machine has its page: {sorted(ids)} / {made}')
for i in made:
    f = ROOT / 'school/lessons' / i / 'index.html'
    s = f.read_text(encoding='utf-8')
    parts = re.findall(r'<h2><b>(\d)</b>', s)
    ok(parts == ['1', '2', '3', '4', '5'], f'{i}: the five parts, in order ({parts})')
    ok(s.find('id="try"') < s.find('How it works'), f'{i}: the challenge comes before the explaining')
    ok('lesson.css' in s, f'{i}: it wears the lab plates')
    ok('data-back="none"' in s and '../back.js' in s, f'{i}: its way out is the lab plate, not the floating BACK chip')
    ok((ROOT / 'school/tests' / (i + '.py')).exists(), f'{i}: it has a play script')
    for h in re.findall(r'href="(\.\.[^"#]*)', s):
        t = (f.parent / h).resolve()
        ok((t / 'index.html').exists() if h.endswith('/') else t.exists(), f'{i}: {h} exists')
print('ok   lessons: every check' if not bad else f'FAIL lessons ({len(bad)})')
sys.exit(1 if bad else 0)
