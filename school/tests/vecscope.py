# Lesson 5 played on a desktop and two phone shapes: a wrong spot is refused, three words find their place, the distances answer.
#   py -3 school/tests/vecscope.py [screenshot-folder]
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
ok("url: '../school/lessons/vecscope/'" in (ROOT / 'arcade/school.js').read_text(encoding='utf-8'), 'the VecScope machine opens the lesson')
with sync_playwright() as p:
    br = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True)
    for tag, w, h, touch in (('desk', 1280, 720, False), ('land', 915, 412, True), ('up', 412, 915, True)):
        c = br.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch); pg = c.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        press = (lambda l: l.tap()) if touch else (lambda l: l.click())
        pg.goto(BASE + 'school/lessons/vecscope/')
        press(pg.locator('[data-spot=food]'))
        ok('Try another spot' in pg.inner_text('#said'), f'{tag}: a wrong spot is refused')
        for n, spot in enumerate(('animals', 'food', 'rides')):
            ok(not pg.locator('#next').is_visible(), f'{tag}: word {n + 1}: Next one waits')
            press(pg.locator(f'[data-spot={spot}]'))
            ok(pg.locator('#dots i.on').count() == n + 1, f'{tag}: word {n + 1} finds its place')
            if n == 1 and SHOTS:
                pg.locator('#try').scroll_into_view_if_needed(); pg.wait_for_timeout(400); pg.screenshot(path=str(SHOTS / f'lesson5_{tag}_1.png'))
            if n < 2: press(pg.locator('#next'))
        press(pg.locator('[data-pair="kitten,bus"]'))
        ok('steps from bus' in pg.inner_text('#far'), f'{tag}: the distance between two words is shown')
        ok(pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), f'{tag}: nothing runs off the side')
        ok(not errs, f'{tag}: no page errors {errs}')
        c.close()
    br.close()
print('ok   lesson vecscope: every check' if not bad else f'FAIL lesson vecscope ({len(bad)})')
sys.exit(1 if bad else 0)
