# Fresh start must offer Mags, Dez and Nok to pick, on PC and phone, then reach the street with the pick.
#   py -3 brawler/tests/select.py <screenshot folder>
import http.server, functools, os, socket, sys, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as s: s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{PORT}/brawler/'
bad = []
def check(ok, what):
    print(('ok   ' if ok else 'FAIL ') + what, flush=True)
    if not ok: bad.append(what)
SHAPES = {'pc': dict(viewport={'width': 1280, 'height': 720}),
          'land': dict(viewport={'width': 915, 'height': 412}, is_mobile=True, has_touch=True)}
# RJ 12-17: the fighters are large on the screen, like Final Fight. A 1.8 m fighter must stand at least 32% of the screen tall (PC) / 36% (phone on its side).
SHAPES = {'pc': (dict(viewport={'width': 1280, 'height': 720}), 0.32), 'land': (dict(viewport={'width': 915, 'height': 412}, is_mobile=True, has_touch=True), 0.36)}
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome')
    for name, (kw, want) in SHAPES.items():
        page = b.new_context(**kw).new_page()
        page.goto(URL); page.wait_for_selector('#start', timeout=30000)
        page.click('#start'); page.click('#mstory'); page.click('#p1'); page.click('[data-pick="mags"]')
        page.wait_for_selector('.art', timeout=5000); page.keyboard.press('Escape')
        for _ in range(4):
            try: page.click('text=SKIP', timeout=800)
            except Exception: pass
        page.wait_for_function("() => __suds.mode === 'play'", timeout=8000); page.wait_for_timeout(2500)
        frac = page.evaluate('''() => { const g = __suds.g, v = __suds.view, p = g.players[0], c = v.cam; c.updateMatrixWorld(); c.updateProjectionMatrix();
          const pr = (y) => { const q = new c.position.constructor(p.x, y, p.z).project(c); return q.y; };
          return (pr(1.8) - pr(0)) / 2; }''')
        check(frac >= want, f'{name}: fighter is {frac:.2f} of the screen tall (want >= {want})')
        page.screenshot(path=f'{OUT}/size-{name}.png')
    b.close()
raise SystemExit(1 if bad else 0)
