# Lesson 7 played on a desktop and two phone shapes: a covered promise is refused, the three holes can be found, the two tests answer differently.
#   py -3 school/tests/fly.py [screenshot-folder]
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
ok("url: '../school/lessons/fly/'" in (ROOT / 'arcade/school.js').read_text(encoding='utf-8'), 'the Loop Fly machine opens the lesson')
with sync_playwright() as p:
    br = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True)
    for tag, w, h, touch in (('desk', 1280, 720, False), ('land', 915, 412, True), ('up', 412, 915, True)):
        c = br.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch); pg = c.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        press = (lambda s: pg.locator(s).tap()) if touch else (lambda s: pg.locator(s).click())
        pg.goto(BASE + 'school/lessons/fly/')
        press('#cols button[data-i="0"]')
        ok('might be covered' in pg.inner_text('#said'), f'{tag}: a promise that has a test is refused')
        for n, hole in enumerate((1, 2, 0)):
            ok(not pg.locator('#next').is_visible(), f'{tag}: game {n + 1}: Next one waits')
            press(f'#cols button[data-i="{hole}"]')
            ok('Found it' in pg.inner_text('#said'), f'{tag}: game {n + 1}: the untested promise is found')
            if n == 2 and SHOTS:
                pg.locator('#try').scroll_into_view_if_needed(); pg.wait_for_timeout(400); pg.screenshot(path=str(SHOTS / f'lesson7_{tag}_1.png'))
            if n < 2: press('#next')
        press('[data-t=lazy]'); ok('all good' in pg.inner_text('#what'), f'{tag}: the lazy test misses the broken lava')
        press('[data-t=real]'); ok('It fails' in pg.inner_text('#what'), f'{tag}: the real test catches it')
        ok(pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), f'{tag}: nothing runs off the side')
        ok(not errs, f'{tag}: no page errors {errs}')
        c.close()
    br.close()
print('ok   lesson fly: every check' if not bad else f'FAIL lesson fly ({len(bad)})')
sys.exit(1 if bad else 0)
