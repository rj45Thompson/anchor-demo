# Lesson 4 played on a desktop and two phone shapes: a wrong rule gets stuck, the right rule reaches the flag in all three rooms.
#   py -3 school/tests/arena.py [screenshot-folder]
import functools, http.server, pathlib, socketserver, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
SHOTS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
class H(http.server.SimpleHTTPRequestHandler):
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
ok("url: '../school/lessons/arena/'" in (ROOT / 'arcade/school.js').read_text(encoding='utf-8'), 'the Agent Arena machine opens the lesson')
with sync_playwright() as p:
    br = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True)
    for tag, w, h, touch in (('desk', 1280, 720, False), ('land', 915, 412, True), ('up', 412, 915, True)):
        c = br.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch); pg = c.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        press = (lambda l: l.tap()) if touch else (lambda l: l.click())
        pg.goto(BASE + 'school/lessons/arena/')
        said = lambda word: pg.wait_for_function('w => document.querySelector("#said").textContent.includes(w)', arg=word, timeout=25000)
        for n, (wrong, right) in enumerate((('up', 'right'), ('right', 'toward'), ('toward', 'hand'))):
            ok(not pg.locator('#next').is_visible(), f'{tag}: room {n + 1}: Next one waits')
            press(pg.locator(f'[data-rule={wrong}]')); said('Stuck!')
            ok(True, f'{tag}: room {n + 1}: "{wrong}" gets stuck')
            press(pg.locator(f'[data-rule={right}]')); said('It made it')
            ok(True, f'{tag}: room {n + 1}: "{right}" reaches the flag')
            if n == 2 and SHOTS:
                pg.locator('#try').scroll_into_view_if_needed(); pg.wait_for_timeout(400); pg.screenshot(path=str(SHOTS / f'lesson4_{tag}_1.png'))
            if n < 2: press(pg.locator('#next'))
        ok(pg.locator('#dots i.on').count() == 3, f'{tag}: the challenge can be finished')
        press(pg.locator('#crank'))
        ok(pg.locator('#loop div.on').inner_text().startswith('Decide'), f'{tag}: the crank turns the loop')
        ok(pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), f'{tag}: nothing runs off the side')
        ok(not errs, f'{tag}: no page errors {errs}')
        c.close()
    br.close()
print('ok   lesson arena: every check' if not bad else f'FAIL lesson arena ({len(bad)})')
sys.exit(1 if bad else 0)
