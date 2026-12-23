# CPU profile of normal fighting at 4x slower CPU: top self-time functions (CDP Profiler). py -3 brawler/tests/prof4.py [sideways|upright]
import os, sys, http.server, functools, socket, threading, collections
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); vw, vh = (844, 390) if (len(sys.argv) < 2 or sys.argv[1] == 'sideways') else (390, 844)
    ctx = b.new_context(viewport={'width': vw, 'height': vh}, is_mobile=True, has_touch=True); page = ctx.new_page()
    page.goto(f'http://127.0.0.1:{PORT}/brawler/?autostart=story&intro=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    page.evaluate("""() => { const g = __suds.g, p = g.players[0]; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); p.x = 14; p.z = 2; p.hp = 9999; for (let i = 0; i < 3; i++) { const f = __suds.core.spawnForTest(g, i % 2 ? 'pigeon' : 'baker', p.x + 2 + i * 1.5, p.z); f.hp = f.max = 9999; } g.spawnT = 1e9; }""")
    page.wait_for_timeout(800); cdp = ctx.new_cdp_session(page); cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4}); cdp.send('Profiler.enable'); cdp.send('Profiler.setSamplingInterval', {'interval': 500}); cdp.send('Profiler.start')
    page.wait_for_timeout(6000); prof = cdp.send('Profiler.stop')['profile']; ctx.close(); b.close()
nodes = {n['id']: n for n in prof['nodes']}; dt = prof['timeDeltas']; self_t = collections.Counter()
for nid, d in zip(prof['samples'], dt): n = nodes[nid]['callFrame']; self_t[(n['functionName'] or '(anon)', os.path.basename(n['url']) or '-', n['lineNumber'])] += d
tot = sum(self_t.values())
print(f'total sampled {tot/1000:.0f} ms')
for (fn, f, ln), t in self_t.most_common(22): print(f'{t/1000:7.0f} ms {100*t/tot:5.1f}%  {fn}  {f}:{ln}')
