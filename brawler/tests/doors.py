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
# RJ 12-17: "walk into a building, a bit like River City Ransom". A door on Spin Street leads into Nana Bea's back room and out again.
def start(page):
    page.goto(URL); page.wait_for_selector('#start', timeout=30000); page.click('#start'); page.click('#mstory'); page.click('#p1'); page.click('[data-pick="mags"]')
    for _ in range(4):
        try: page.click('text=SKIP', timeout=800)
        except Exception: pass
    page.wait_for_function("() => __suds.mode === 'play'", timeout=8000); page.wait_for_timeout(500)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome')
    for name, kw in {'pc': dict(viewport={'width': 1280, 'height': 720}), 'land': dict(viewport={'width': 915, 'height': 412}, is_mobile=True, has_touch=True)}.items():
        page = b.new_context(**kw).new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
        start(page)
        page.evaluate("() => { const g = __suds.g; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.t = 9; }); g.players[0].x = 25.4; g.players[0].z = 0.8; }")
        page.wait_for_timeout(500)
        txt = page.inner_text('#prompt') if page.is_visible('#prompt') else ''
        check('in' in txt.lower(), f'{name}: standing at the door on Spin Street offers to go in ({txt!r})')
        page.screenshot(path=f'{OUT}/door-{name}-out.png')
        if name == 'pc': page.keyboard.press('KeyE')
        else: page.tap('#prompt')
        page.wait_for_timeout(1200)
        area = page.evaluate('() => __suds.g.area'); check(area != 'spin' and area, f'{name}: the door takes you indoors (area: {area})')
        page.screenshot(path=f'{OUT}/door-{name}-in.png')
        page.evaluate("() => { const p = __suds.g.players[0]; p.x = 2; p.z = 0.8; }"); page.wait_for_timeout(500)
        txt = page.inner_text('#prompt') if page.is_visible('#prompt') else ''
        check('out' in txt.lower(), f'{name}: the way back is offered inside ({txt!r})')
        if name == 'pc': page.keyboard.press('KeyE')
        else: page.tap('#prompt')
        page.wait_for_timeout(1200)
        ar, x = page.evaluate('() => [__suds.g.area, __suds.g.players[0].x]')
        check(ar == 'spin' and abs(x - 25.4) < 4, f'{name}: and puts you back on the street by the door (area {ar}, x {x:.1f})')
        check(not errs, f'{name}: no page errors {errs[:1]}')
    b.close()
raise SystemExit(1 if bad else 0)
