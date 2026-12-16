# Lesson 6 played on a desktop and two phone shapes: with the switches off the ball is missed, with the right switches all three rounds finish.
#   py -3 school/tests/gatefly.py [screenshot-folder]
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
ok("url: '../school/lessons/gatefly/'" in (ROOT / 'arcade/school.js').read_text(encoding='utf-8'), 'the Gate Fly machine opens the lesson')
with sync_playwright() as p:
    br = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True)
    for tag, w, h, touch in (('desk', 1280, 720, False), ('land', 915, 412, True), ('up', 412, 915, True)):
        c = br.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch); pg = c.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        press = (lambda s: pg.locator(s).tap()) if touch else (lambda s: pg.locator(s).click())
        pg.goto(BASE + 'school/lessons/gatefly/')
        def drop(word):
            press('#go'); pg.wait_for_function('w => document.querySelector("#said").textContent.includes(w)', arg=word, timeout=25000)
        drop('caught 0 of 1'); ok(True, f'{tag}: with both switches off the ball is missed')
        press('#gL'); drop('Caught!'); ok(True, f'{tag}: the left switch catches a ball on the left')
        press('#next'); ok(not pg.locator('#next').is_visible(), f'{tag}: Next one waits')
        drop('caught 0 of 1'); ok(True, f'{tag}: the left switch alone misses a ball on the right')
        press('#gR'); drop('Caught!'); ok(True, f'{tag}: the right switch catches it')
        press('#next'); drop('Both!'); ok(pg.locator('#dots i.on').count() == 3, f'{tag}: both switches catch both balls')
        if SHOTS: pg.locator('#try').scroll_into_view_if_needed(); pg.wait_for_timeout(400); pg.screenshot(path=str(SHOTS / f'lesson6_{tag}_1.png'))
        ok(pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), f'{tag}: nothing runs off the side')
        ok(not errs, f'{tag}: no page errors {errs}')
        c.close()
    br.close()
print('ok   lesson gatefly: every check' if not bad else f'FAIL lesson gatefly ({len(bad)})')
sys.exit(1 if bad else 0)
