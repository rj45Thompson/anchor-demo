"""What the slow game steps are made of: the skyfilm player plays the full sky under Chrome's CPU profiler, and only the steps over 10 ms are added up, by function (own time, and with what it calls).
py -3 dday/tests/slowstep.py [seconds] [url flags]   (needs the graphics card alone)"""
import sys, re, functools, http.server, threading, pathlib, collections
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]; SEC = int(sys.argv[1]) if len(sys.argv) > 1 else 40; FLAGS = sys.argv[2] if len(sys.argv) > 2 else 'full'
PLAYER = re.search(r'PLAYER = """(.*?)"""', (ROOT / 'dday/tests/skyfilm.py').read_text(encoding='utf8'), re.S).group(1)
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 915, 'height': 412}, has_touch=True, is_mobile=True); ctx.add_init_script("localStorage['dday-18']='1'")
    g = ctx.new_page(); g.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?waves&noclip&nocine&fixedres&{FLAGS}'); g.wait_for_function('window.__dday && window.__warmDone', timeout=240000); g.wait_for_timeout(800)
    g.click('#go'); g.wait_for_function('__dday.S.mode === "play"', timeout=30000); g.keyboard.press('Digit2'); g.wait_for_timeout(15000)
    c = ctx.new_cdp_session(g); c.send('Profiler.enable'); c.send('Profiler.setSamplingInterval', {'interval': 250}); c.send('Profiler.start')
    print(g.evaluate(PLAYER, SEC), flush=True); prof = c.send('Profiler.stop')['profile']; b.close()
nodes = {n['id']: n for n in prof['nodes']}; up = {k: n['id'] for n in prof['nodes'] for k in n.get('children', [])}
name = lambda i: (lambda f: f"{f['functionName'] or '(anon)'} {f['url'].split('/')[-1]}:{f['lineNumber'] + 1}")(nodes[i]['callFrame'])
def stack(i):
    out = []
    while i in nodes: out.append(name(i)); i = up.get(i)
    return out
is_step = lambda s: any(n.startswith('step main.js') for n in s); runs, cur = [], []
for sid, d in zip(prof['samples'], prof['timeDeltas'][1:] + [0]):
    s = stack(sid)
    if is_step(s) or (cur and s[0].startswith(('(program)', '(garbage'))): cur.append((s, d))
    elif cur: runs.append(cur); cur = []
long = [r for r in runs if sum(d for _, d in r) > 10000]
print(len(runs), 'steps,', len(long), 'over 10 ms')
for title, group in (('SLOW', long), ('ALL', runs)):
    own, incl = collections.Counter(), collections.Counter()
    for r in group:
        for s, d in r:
            own[s[0]] += d
            for n in set(s): incl[n] += d
    n = len(group) or 1
    print(title, 'own time, ms a step'); [print(f'  {v / 1000 / n:7.2f}  {k}') for k, v in own.most_common(14)]
    print(title, 'with what it calls'); [print(f'  {v / 1000 / n:7.2f}  {k}') for k, v in incl.most_common(24)]
