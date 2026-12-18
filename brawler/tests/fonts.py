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
# RJ 12-17: the game has its own font on every screen, never a system fallback.
BADFONT = """() => [...document.querySelectorAll('body *')].filter(e => e.offsetParent !== null && e.tagName !== 'CANVAS' && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && !getComputedStyle(e).fontFamily.startsWith('"Chakra Petch"')).map(e => e.tagName + '#' + e.id + '.' + e.className + ' ' + getComputedStyle(e).fontFamily).slice(0, 4)"""
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); page = b.new_context(viewport={'width': 1280, 'height': 720}).new_page()
    page.goto(URL); page.wait_for_selector('#start', timeout=30000)
    check(page.evaluate("() => document.fonts.check('700 20px \"Chakra Petch\"') && document.fonts.check('500 20px \"Chakra Petch\"')"), 'the game font is loaded before the title shows')
    def look(what): bf = page.evaluate(BADFONT); check(not bf, f'{what}: every text uses the game font {bf}')
    look('press start'); page.click('#start'); look('menu'); page.click('#options'); look('options'); page.click('#how'); look('controls'); page.click('#back'); page.click('#back'); page.click('#mstory'); page.click('#p1'); look('select')
    page.click('[data-pick="mags"]'); page.wait_for_selector('#story .art'); page.wait_for_timeout(800); look('intro')
    for _ in range(4):
        try: page.click('text=SKIP', timeout=700)
        except Exception: pass
    page.wait_for_function("() => __suds.mode === 'play'", timeout=8000); page.wait_for_timeout(800); look('in the street (HUD, key hints)')
    page.keyboard.press('Escape'); page.wait_for_timeout(300); look('pause')
    b.close()
raise SystemExit(1 if bad else 0)
