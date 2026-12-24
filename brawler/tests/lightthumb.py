# A LIGHT thumb on the real touch stick (CDP touch events), a foe close by: push left lightly, let go, push right lightly... The face must follow the stick at once and the foe at rest. Films 12 s, prints faces.
#   py -3 brawler/tests/lightthumb.py <out folder> [local|url]   (UP=1 upright)
import sys, os, glob, http.server, functools, socket, threading, time
from playwright.sync_api import sync_playwright
OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True); BASE = sys.argv[2] if len(sys.argv) > 2 else 'local'; UP = os.environ.get('UP')
if BASE == 'local':
    ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
    class Q(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
        def log_message(self, *a): pass
    with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
    threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start(); BASE = f'http://127.0.0.1:{PORT}/brawler/'
VW, VH = (390, 844) if UP else (844, 390); errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); ctx = b.new_context(viewport={'width': VW, 'height': VH}, is_mobile=True, has_touch=True, record_video_dir=OUT, record_video_size={'width': VW, 'height': VH})
    page = ctx.new_page(); page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(BASE + '?autostart=story&intro=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    page.evaluate("""() => { const g = __suds.g, p = g.players[0]; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); p.x = 14; p.z = 2; p.hp = 9999; const f = __suds.core.spawnForTest(g, 'baker', p.x + 2.2, p.z); f.hp = f.max = 9999; f.frozen = true; g.spawnT = 1e9; window.__log = []; setInterval(() => window.__log.push([__suds.g.players[0].face, __suds.g.players[0].state, +__suds.g.players[0].vx.toFixed(1)]), 50); }""")
    r = page.evaluate("() => { const e = document.querySelector('#stick').getBoundingClientRect(); return [e.x + e.width / 2, e.y + e.height / 2, e.width * 1.6]; }"); cx, cy, w = r
    cdp = ctx.new_cdp_session(page)
    def touch(kind, x, y): cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': 1}] if kind != 'touchEnd' else []})
    r1 = w * 0.18   # a light thumb: about a third of the stick's travel
    for dx in (-1, 0, 1, 0, -1, 0, 1, 0):
        if dx: touch('touchStart', cx, cy); touch('touchMove', cx + dx * r1, cy); page.wait_for_timeout(1100); touch('touchEnd', 0, 0)
        else: page.wait_for_timeout(900)
    log = page.evaluate('() => window.__log'); b.close()
faces = ''.join('R' if x[0] > 0 else 'L' for x in log[::4]); print('face every 0.2 s (push left, rest, right, rest, left, rest, right, rest):', faces); print('vx every 0.2 s:', [x[2] for x in log[::4]]); print('errors', errs[:2]); print(glob.glob(os.path.join(OUT, '*.webm')))
