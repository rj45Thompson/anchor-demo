# Lesson 3 played on a desktop and two phone shapes: a wrong fact is refused, three questions can be answered, the missing-fact poke works.
#   py -3 school/tests/engine.py [screenshot-folder]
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
ok("url: '../school/lessons/engine/'" in (ROOT / 'arcade/school.js').read_text(encoding='utf-8'), 'the Knowledge Engine machine opens the lesson')
with sync_playwright() as p:
    br = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True)
    for tag, w, h, touch in (('desk', 1280, 720, False), ('land', 915, 412, True), ('up', 412, 915, True)):
        c = br.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch); pg = c.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        press = (lambda l: l.tap()) if touch else (lambda l: l.click())
        pg.goto(BASE + 'school/lessons/engine/')
        fact = lambda i: pg.locator('#facts button').nth(i)
        press(fact(1))
        ok('does not help' in pg.inner_text('#said'), f'{tag}: a fact that does not help is refused')
        for n, need in enumerate(([0, 3], [1, 4], [2, 3])):
            ok(not pg.locator('#next').is_visible(), f'{tag}: question {n + 1}: Next one waits')
            for i in need: press(fact(i))
            ok('Snap!' in pg.inner_text('#said'), f'{tag}: question {n + 1} can be answered')
            if n == 0 and SHOTS:
                pg.locator('#try').scroll_into_view_if_needed(); pg.wait_for_timeout(400); pg.screenshot(path=str(SHOTS / f'lesson3_{tag}_1.png'))
            if n < 2: press(pg.locator('#next'))
        ok(pg.locator('#dots i.on').count() == 3, f'{tag}: the challenge can be finished')
        press(pg.locator('#pull'))
        ok('I am missing a fact' in pg.inner_text('#trail'), f'{tag}: with the fact pulled out it says it does not know')
        # play-test 12-17: the Knowledge Engine has no way back of its own
        press(pg.locator('a.btn[href*="engine.html"]'))
        try:
            pg.wait_for_selector('#toLesson', timeout=5000)
            ok(pg.url.endswith('school/lessons/engine/'), f'{tag}: the engine opens with the lesson still under it')
            if SHOTS: pg.wait_for_timeout(2500); pg.screenshot(path=str(SHOTS / f'lesson3_{tag}_3.png'))
            press(pg.locator('#toLesson'))
            ok(not pg.locator('#demoView').count() and pg.locator('#dots i.on').count() == 3, f'{tag}: one tap is back in the lesson, where it was left')
        except Exception as e:
            ok(False, f'{tag}: the Knowledge Engine has no way back to the lesson ({pg.url}) {str(e)[:120]}')
            pg.goto(BASE + 'school/lessons/engine/')
        ok(pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), f'{tag}: nothing runs off the side')
        for href in pg.eval_on_selector_all('main a', "a => a.map(x => x.href)"):
            if href.startswith(BASE):
                path = href[len(BASE):].split('#')[0]
                ok((ROOT / path / 'index.html').exists() if path.endswith('/') else (ROOT / path).exists(), f'{tag}: {path} exists')
        ok(not errs, f'{tag}: no page errors {errs}')
        c.close()
    br.close()
print('ok   lesson engine: every check' if not bad else f'FAIL lesson engine ({len(bad)})')
sys.exit(1 if bad else 0)
