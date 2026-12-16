"""Words sweep 12-16. py -3 polish/week/checks/words_sweep.py <drag|guitar|devtalk>"""
import pathlib, re, sys
R = pathlib.Path(__file__).resolve().parents[4]
t = lambda p: (R / p).read_text(encoding='utf8')
bad = []
k = sys.argv[1]
if k == 'drag':  # street racers talking with no contractions read as machine-written (Nigel is formal on purpose)
    s = t('dragstory/story.js'); s = s[s.index('export const CHAPTERS'):]
    stiff = re.compile(r"\b(do not|does not|did not|cannot|will not|I am|you are|it is(?!\.)|it was not|who is)\b", re.I)
    nigel = re.search(r"title: 'The Quicker Car'.*?(?=\{ title: 'Vee')", s, re.S).group(0)
    for line in s.replace(nigel, '').splitlines():
        if re.match(r"\s*\['',", line): continue   # narrator
        for m in stiff.finditer(line): bad.append(m.group(0) + '  <-  ' + line.strip()[:100])
elif k == 'guitar':  # "judge/judged" is our code's word, not a player's
    for f in ('guitar/index.html', 'guitar/app.js'):
        for m in re.finditer(r"same judge|Nothing is judged|Nothing can be judged", t(f)): bad.append(f + ': ' + m.group(0))
elif k == 'devtalk':
    for f, w in (('shatterbelt/index.html', 'FROM THE SEED AND YOUR INPUTS'), ('jukebox/app.js', 'a touch human: now')):
        if w in t(f): bad.append(f + ': ' + w)
else: sys.exit('which?')
print('\n'.join(bad) or 'ok'); sys.exit(bool(bad))
