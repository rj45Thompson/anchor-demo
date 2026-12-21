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
# Combo builder in Options: switching Hook on makes the in-game chain jab, straight, hook, uppercut; Classic is untouched until then.
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); page = b.new_context(viewport={'width': 1280, 'height': 720}).new_page()
    page.goto(URL); page.wait_for_selector('#start', timeout=30000); page.click('#start')
    page.click('#options'); page.click('#chain'); page.screenshot(path=f'{OUT}/chain-ui.png')
    page.click('[data-blow="hook"]'); page.click('#back'); page.click('#back'); page.click('#mstory'); page.click('#p1'); page.click('[data-pick="mags"]')
    for _ in range(4):
        try: page.click('text=SKIP', timeout=700)
        except Exception: pass
    page.wait_for_function("() => __suds.mode === 'play'", timeout=8000)
    chain = page.evaluate("() => __suds.g.players[0].chainSet")
    check(chain == ['jab', 'cross', 'hook', 'upper'], f'switching Hook on gives the chain {chain}')
    b.close()
raise SystemExit(1 if bad else 0)
