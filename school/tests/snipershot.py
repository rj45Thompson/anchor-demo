# Lesson 8 played on a desktop and two phone shapes: a dear move is refused, three good shots finish it, halving beats one-by-one.
#   py -3 school/tests/snipershot.py [screenshot-folder]
import functools, http.server, pathlib, socketserver, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
SHOTS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, *a): pass
srv = S(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_address[1]}/'
bad = []
def ok(c, m):
    print(('ok   ' if c else 'FAIL ') + m, flush=True)
    if not c: bad.append(m)
ok("url: '../school/lessons/snipershot/'" in (ROOT / 'arcade/school.js').read_text(encoding='utf-8'), 'the Snipershot machine opens the lesson')
with sync_playwright() as p:
    br = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True)
    for tag, w, h, touch in (('desk', 1280, 720, False), ('land', 915, 412, True), ('up', 412, 915, True)):
        c = br.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch); pg = c.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        press = (lambda s: pg.locator(s).tap()) if touch else (lambda s: pg.locator(s).click())
        pg.goto(BASE + 'school/lessons/snipershot/')
        press('#opts button[data-i="0"]')
        ok('40 minutes' in pg.inner_text('#said') and pg.locator('#dots i.on').count() == 0, f'{tag}: a dear move is refused and says why')
        for n, best in enumerate((1, 2, 0)):
            ok(not pg.locator('#next').is_visible(), f'{tag}: problem {n + 1}: Next one waits')
            press(f'#opts button[data-i="{best}"]')
            ok(pg.locator('#dots i.on').count() == n + 1, f'{tag}: problem {n + 1}: the cheap telling move wins')
            if n == 1 and SHOTS:
                pg.locator('#try').scroll_into_view_if_needed(); pg.wait_for_timeout(400); pg.screenshot(path=str(SHOTS / f'lesson8_{tag}_1.png'))
            if n < 2: press('#next')
        press('#half'); pg.wait_for_function("document.querySelector('#count').textContent.includes('Found it in 4 questions')", timeout=15000)
        ok(True, f'{tag}: halving finds it in 4 questions')
        press('#one'); pg.wait_for_function("document.querySelector('#count').textContent.includes('Found it in 14 tries')", timeout=15000)
        ok(True, f'{tag}: one by one takes 14 tries')
        ok(pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), f'{tag}: nothing runs off the side')
        ok(not errs, f'{tag}: no page errors {errs}')
        c.close()
    br.close()
print('ok   lesson snipershot: every check' if not bad else f'FAIL lesson snipershot ({len(bad)})')
sys.exit(1 if bad else 0)
