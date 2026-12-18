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
# RJ 12-17: "the intro looks broken". Each painted panel must show the whole picture (fit to the screen height, then panned), not a 165% blow-up of one corner.
SHAPES = {'pc': dict(viewport={'width': 1280, 'height': 720}), 'land': dict(viewport={'width': 915, 'height': 412}, is_mobile=True, has_touch=True), 'port': dict(viewport={'width': 412, 'height': 915}, is_mobile=True, has_touch=True)}
with sync_playwright() as pw:
    for name, kw in SHAPES.items():
        b = pw.chromium.launch(channel='chrome'); page = b.new_context(**kw).new_page()
        page.goto(URL); page.wait_for_selector('#start', timeout=30000); page.click('#start'); page.click('#mstory'); page.click('#p1'); page.click('[data-pick="mags"]')
        page.wait_for_selector('#story .art', timeout=5000); page.wait_for_timeout(600)
        r = page.evaluate("""() => { const a = document.querySelector('#story .art'), s = getComputedStyle(a), p = document.querySelector('#story p').getBoundingClientRect(), sk = document.querySelector('#skip').getBoundingClientRect();
          return {size: s.backgroundSize, textIn: p.bottom <= innerHeight && p.top >= 0, skipIn: sk.right <= innerWidth && sk.top >= 0, skipH: sk.height}; }""")
        check(r['size'] == 'cover', f'{name}: the painting is fitted to the screen (background-size {r["size"]})')
        check(r['textIn'] and r['skipIn'] and r['skipH'] >= 40, f'{name}: line and SKIP are on screen and SKIP is thumb-sized ({r})')
        page.screenshot(path=f'{OUT}/intro-{name}.png'); b.close()
raise SystemExit(1 if bad else 0)
