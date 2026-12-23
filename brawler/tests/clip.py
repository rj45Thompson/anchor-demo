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
    page.evaluate("() => { const g = __suds.g, C = __suds.core, p = g.players[0]; g.spawnT = 1e9; p.hp = 1e5; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.x += 60; }); window.__f = C.spawnForTest(g, 'baker', p.x + 3.2, p.z); window.__f.hp = 90; setInterval(() => { p.inv = 1; }, 16); }")
    rect = lambda m: page.evaluate("(m) => { const b = document.querySelector(`#pads [data-move=${m}], #pads [data-pad=${m}]`); const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }", m)
    srect = page.evaluate("() => { const r = document.querySelector('#stick').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width]; }")
    cdp = ctx.new_cdp_session(page); sx, sy, sw = srect
    def raw(kind, pts): cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': pts})
    stick = lambda dx, dy: {'x': sx + dx * sw * 0.45, 'y': sy + dy * sw * 0.45, 'id': 1}
    def tap(m, hold=70, keep=None):
        x, y = rect(m); pts = ([keep] if keep else []) + [{'x': x, 'y': y, 'id': 2}]; raw('touchStart', pts); page.wait_for_timeout(hold); raw('touchEnd', [keep] if keep else [])
        if keep: raw('touchStart', [keep])
    # 1. walk up and down the street (real stick), foe closing in
    raw('touchStart', [stick(0, 0)])
    for dx, dy, ms in [(0.3, -1, 900), (0.2, -1, 500), (0.3, 1, 1100), (0.4, 1, 600), (0.6, 0, 500), (0.9, 0, 700)]:
        raw('touchMove', [stick(dx, dy)]); page.wait_for_timeout(ms)
    raw('touchMove', [stick(0.15, 0)]); page.wait_for_timeout(250)
    # 2. one light > medium > heavy chain
    for m, wait in [('jab', 260), ('hook', 330), ('upper', 900)]:
        tap(m, keep=stick(0.15, 0)); page.wait_for_timeout(wait)
    # 3. a running jump kick
    raw('touchMove', [stick(0.9, 0)]); page.wait_for_timeout(200); tap('jump', keep=stick(0.9, 0)); page.wait_for_timeout(200); tap('kick', keep=stick(0.9, 0)); page.wait_for_timeout(1200)
    raw('touchEnd', []); page.wait_for_timeout(500); ctx.close(); b.close()
print('clip saved in', OUT, [f for f in os.listdir(OUT) if f.endswith('.webm')])
