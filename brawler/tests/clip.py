# A short phone clip (webm) of the arcade pad in use: six blows, a chord, a jump, with a Butcher in front.   py -3 brawler/tests/clip.py <out folder>
import http.server, functools, os, socket, sys, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as s: s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); ctx = b.new_context(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True, record_video_dir=OUT, record_video_size={'width': 844, 'height': 390})
    page = ctx.new_page(); page.goto(f'http://127.0.0.1:{PORT}/brawler/?autostart=story'); page.wait_for_timeout(1500)
    for _ in range(3):
        try: page.tap('text=SKIP', timeout=800)
        except Exception: pass
    page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=60000); page.wait_for_timeout(1000)
    page.evaluate("() => { const g = __suds.g, C = __suds.core, p = g.players[0]; g.spawnT = 1e9; p.hp = 1e5; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.x += 60; }); window.__f = C.spawnForTest(g, 'baker', p.x + 1.5, p.z); window.__f.hp = 1e5; setInterval(() => { const f = window.__f; if (f.state === 'ko') return; f.vx = 0; f.vz = 0; if (f.state === 'down' || f.state === 'getup') return; f.x = p.x + 1.5; f.z = p.z + 0.2; if (f.state !== 'hurt') f.state = 'idle'; }, 16); }")
    rect = lambda m: page.evaluate("(m) => { const b = document.querySelector(`#pads [data-move=${m}], #pads [data-pad=${m}]`); const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }", m)
    cdp = ctx.new_cdp_session(page)
    def tap(m, hold=70):
        x, y = rect(m); cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y, 'id': 1}]}); page.wait_for_timeout(hold); cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    for m in ['jab', 'hook', 'upper', 'front', 'kick', 'heavykick', 'jump', 'jab', 'hook', 'upper']:
        tap(m); page.wait_for_timeout(650)
    page.wait_for_timeout(500); ctx.close(); b.close()
print('clip saved in', OUT, [f for f in os.listdir(OUT) if f.endswith('.webm')])
