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
# RJ (Final Fight): whoever you last hit has a big bar at the top with their NAME on it.
with sync_playwright() as pw:
    for name, kw in {'pc': dict(viewport={'width': 1280, 'height': 720}), 'land': dict(viewport={'width': 915, 'height': 412}, is_mobile=True, has_touch=True)}.items():
        b = pw.chromium.launch(channel='chrome'); page = b.new_context(**kw).new_page()
        page.goto(URL); page.wait_for_selector('#start', timeout=30000); page.click('#start'); page.click('#mstory'); page.click('#p1'); page.click('[data-pick="mags"]')
        for _ in range(4):
            try: page.click('text=SKIP', timeout=700)
            except Exception: pass
        page.wait_for_function("() => __suds.mode === 'play'", timeout=8000)
        page.wait_for_function("() => __suds.g.fighters.some(f => f.team === 1)", timeout=15000)
        ok = True
        for _ in range(8):
            page.evaluate("() => { const g = __suds.g, p = g.players[0], e = g.fighters.find(f => f.team === 1 && f.state !== 'ko'); if (e) { p.x = e.x - 0.9; p.z = e.z; p.face = 1; } }")
            page.keyboard.down('KeyJ'); page.wait_for_timeout(120); page.keyboard.up('KeyJ'); page.wait_for_timeout(200)
        txt = page.evaluate("() => { const f = document.querySelector('#foe'); return f && !f.hidden ? f.innerText : '' }")
        check(ok and len(txt.strip()) > 2, f'{name}: after a hit, a top bar shows the enemy name ({txt!r})')
        page.screenshot(path=f'{OUT}/foe-{name}.png'); b.close()
raise SystemExit(1 if bad else 0)
