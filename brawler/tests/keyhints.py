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
# RJ 12-17: "on PC, I couldn't tell which keys". Keys are shown on screen while you learn them; each fades once you have used it. None on a phone.
def start(page):
    page.goto(URL); page.wait_for_selector('#start', timeout=30000); page.click('#start'); page.click('#mstory'); page.click('#p1'); page.click('[data-pick="mags"]')
    for _ in range(4):
        try: page.click('text=SKIP', timeout=800)
        except Exception: pass
    page.wait_for_function("() => __suds.mode === 'play'", timeout=8000); page.wait_for_timeout(600)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome')
    page = b.new_context(viewport={'width': 1280, 'height': 720}).new_page(); start(page)
    names = page.eval_on_selector_all('#keyhints [data-hint]:not(.used)', 'els => els.map(e => e.dataset.hint + "=" + e.innerText.replace(/\\s+/g, " ").trim())')
    check(len(names) >= 6, f'pc: key hints for move, punch, kick, block, grab, pause are on screen ({names})')
    page.screenshot(path=f'{OUT}/keys-pc.png')
    page.keyboard.press('KeyJ'); page.wait_for_timeout(1800)
    left = page.eval_on_selector_all('#keyhints [data-hint]', 'els => els.filter(e => getComputedStyle(e).opacity > 0.05).map(e => e.dataset.hint)')
    check('punch' not in left and 'kick' in left, f'pc: after a punch the punch hint has faded and kick has not ({left})')
    page.close()
    page = b.new_context(viewport={'width': 915, 'height': 412}, is_mobile=True, has_touch=True).new_page(); start(page)
    check(page.evaluate("() => { const k = document.querySelector('#keyhints'); return !k || k.offsetParent === null || !k.children.length }"), 'phone: no key hints')
    b.close()
raise SystemExit(1 if bad else 0)
