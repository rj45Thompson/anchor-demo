"""The week loop's gate (the rule taken from lightloop: a check that has never failed proves nothing).
  next            the first open item
  red ID          run the item's check BEFORE the fix: it must FAIL (recorded)
  green ID        after the fix: the check must PASS and the base tests must pass; only then is the item done
  add ID "title" "check command"     put a new item at the end of the queue
  block ID "why"  park an item that needs the owner
  status          counts, and what waits for the owner
  selftest        plants: the driver refuses what it should"""
import json, pathlib, subprocess, sys, time
HERE = pathlib.Path(__file__).parent; GAME = HERE.parent.parent; Q = HERE / 'queue.json'
BASE = ['node sim.test.mjs', 'node story.test.mjs', 'node street.test.mjs', 'node backkey.test.mjs', 'node ../arcade/arcade.test.mjs']

def load(q=Q): return json.loads(q.read_text(encoding='utf8'))
def save(d, q=Q): q.write_text(json.dumps(d, indent=1, ensure_ascii=False) + '\n', encoding='utf8')
def run(cmd): return subprocess.run(cmd, shell=True, cwd=GAME, capture_output=True, text=True, encoding='utf8', errors='replace', timeout=1200)
def item(d, i):
    for x in d['items']:
        if x['id'] == i: return x
    raise SystemExit('no item ' + i)
def next_open(d): return next((x for x in d['items'] if x['state'] in ('open', 'red')), None)

def red(d, i, runner=run):
    x = item(d, i)
    if not x.get('check'): raise SystemExit(i + ': write a check first (polish/week/checks/), then set it with add or in queue.json')
    if runner(x['check']).returncode == 0: raise SystemExit(i + ': REFUSED, the check passes before any fix, so it cannot show the fix')
    x['state'] = 'red'; x['red_at'] = time.strftime('%Y-%m-%d %H:%M'); return 'red recorded'

def green(d, i, runner=run, base=BASE):
    x = item(d, i)
    if x['state'] != 'red': raise SystemExit(i + ': REFUSED, the check was never seen failing (run red first)')
    r = runner(x['check'])
    if r.returncode != 0: raise SystemExit(i + ': still failing\n' + (r.stdout + r.stderr)[-1500:])
    for cmd in base:
        r = runner(cmd)
        if r.returncode != 0: raise SystemExit(i + ': REFUSED, ' + cmd + ' broke\n' + (r.stdout + r.stderr)[-1500:])
    x['state'] = 'done'; x['done_at'] = time.strftime('%Y-%m-%d %H:%M'); return 'done'

def selftest():
    class R:
        def __init__(s, c): s.returncode, s.stdout, s.stderr = c, '', ''
    bad = 0
    def plant(name, ok):
        nonlocal bad; bad += not ok; print(('ok   ' if ok else 'FAIL ') + name)
    def refuses(f):
        try: f(); return False
        except SystemExit: return True
    d = {'items': [{'id': 'a', 'check': 'c', 'state': 'open'}]}
    plant('a check that already passes is refused', refuses(lambda: red(d, 'a', lambda c: R(0))))
    plant('done without ever seeing red is refused', refuses(lambda: green(d, 'a', lambda c: R(0), [])))
    red(d, 'a', lambda c: R(1))
    plant('a still failing check is refused', refuses(lambda: green(d, 'a', lambda c: R(1), [])))
    plant('a broken base test is refused', refuses(lambda: green(d, 'a', lambda c: R(1 if c == 'base' else 0), ['base'])))
    plant('red then green is done', green(d, 'a', lambda c: R(0), ['base']) == 'done' and d['items'][0]['state'] == 'done')
    return 1 if bad else 0

def main(a):
    if a[0] == 'selftest': return selftest()
    d = load()
    if a[0] == 'next': print(json.dumps(next_open(d), indent=1)); return 0
    if a[0] == 'status':
        for s in ('open', 'red', 'done', 'blocked'): print(s, sum(x['state'] == s for x in d['items']))
        for x in d['items']:
            if x['state'] == 'blocked': print('  waits for RJ:', x['id'], '-', x.get('why', ''))
        return 0
    if a[0] == 'red': print(red(d, a[1]))
    elif a[0] == 'green': print(green(d, a[1]))
    elif a[0] == 'add': d['items'].append({'id': a[1], 'title': a[2], 'check': a[3] if len(a) > 3 else '', 'state': 'open'}); print('added', a[1])
    elif a[0] == 'block': x = item(d, a[1]); x['state'] = 'blocked'; x['why'] = a[2]; print('blocked', a[1])
    else: raise SystemExit(__doc__)
    save(d); return 0

if __name__ == '__main__': sys.exit(main(sys.argv[1:] or ['status']))
