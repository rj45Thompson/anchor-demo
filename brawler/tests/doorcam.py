# Through the door at every frame: camera x, Suds x and the street; where does the picture jump? (the wall change RJ/lobby saw in the door sequence)
import os, sys, http.server, functools, socket, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); ctx = b.new_context(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True); page = ctx.new_page()
    page.goto(f'http://127.0.0.1:{PORT}/brawler/?autostart=story&intro=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    page.evaluate("() => { const g = __suds.g, p = g.players[0]; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; p.hp = 9999; p.x = __suds.core.AREAS[g.area].length - 4.5; p.z = 2; p.face = 1; window.__c = []; (function t() { const v = __suds.view, g = __suds.g, p = g.players[0]; window.__c.push([performance.now(), v.camX, p.x, g.area, g.door ? +g.door.t.toFixed(2) : -1, v.screen(p.x, 1, p.z).x / innerWidth]); requestAnimationFrame(t); })(); }")
    page.wait_for_timeout(1500); page.keyboard.down('KeyD'); page.wait_for_timeout(4500); page.keyboard.up('KeyD'); c = page.evaluate('() => window.__c'); b.close()
prev = None; out = []
for i, r in enumerate(c):
    if prev and r[1] is not None and prev[1] is not None and r[3] == prev[3] and abs(r[1] - prev[1]) > 0.3: out.append(('camera jump', round(r[0] - c[0][0]), prev[3], round(prev[1], 2), round(r[1], 2), 'door t', r[4]))
    if prev and r[3] != prev[3]: out.append(('street change', round(r[0] - c[0][0]), prev[3], '->', r[3], 'door t', r[4], 'cam', prev[1], r[1], 'hero screen x', round(r[5], 2)))
    prev = r
for o in out: print(o)
print('frames', len(c), 'max hero screen x after change:', max(r[5] for r in c if r[4] > 0.9) if any(r[4] > 0.9 for r in c) else None)
