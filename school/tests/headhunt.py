# Lesson 2 played on a desktop and two phone shapes: three words can be tapped through, a real head glows, the slider changes the glow.
#   py -3 school/tests/headhunt.py [screenshot-folder]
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
ok("url: '../school/lessons/headhunt/'" in (ROOT / 'arcade/school.js').read_text(encoding='utf-8'), 'the Head Hunt machine opens the lesson')
with sync_playwright() as p:
    br = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True)
    for tag, w, h, touch in (('desk', 1280, 720, False), ('land', 915, 412, True), ('up', 412, 915, True)):
        c = br.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch); pg = c.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        press = (lambda l: l.tap()) if touch else (lambda l: l.click())
        pg.goto(BASE + 'school/lessons/headhunt/')
        pg.wait_for_selector('#words button', timeout=20000)
        for n in range(3):
            ok(not pg.locator('#next').is_visible(), f'{tag}: round {n + 1}: Next one waits until a word is tapped')
            press(pg.locator('#words button').first)
            said = pg.inner_text('#said')
            ok('inside GPT-2 puts' in said, f'{tag}: round {n + 1} names the head that looks there: {said[:90]}')
            ok(pg.evaluate("Math.max(...[...document.querySelectorAll('#words .heat')].map(e => +e.style.opacity)) > 0.15"), f'{tag}: round {n + 1} glows')
            if n == 1 and SHOTS:
                pg.locator('#try').scroll_into_view_if_needed(); pg.wait_for_timeout(400); pg.screenshot(path=str(SHOTS / f'lesson2_{tag}_1.png'))
            if n < 2: press(pg.locator('#next'))
        ok(pg.locator('#dots i.on').count() == 3, f'{tag}: the challenge can be finished')
        glow = "[...document.querySelectorAll('#play .heat')].map(e => e.style.opacity).join()"
        before = pg.evaluate(glow); pg.locator('#head').fill('5'); pg.wait_for_timeout(200)
        ok(pg.evaluate(glow) != before and pg.inner_text('#headN') == '5', f'{tag}: the slider changes where the head looks')
        ok(pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), f'{tag}: nothing runs off the side')
        for href in pg.eval_on_selector_all('main a', "a => a.map(x => x.href)"):
            if href.startswith(BASE): ok((ROOT / href[len(BASE):] / 'index.html').exists(), f'{tag}: {href[len(BASE):]} exists')
        ok(not errs, f'{tag}: no page errors {errs}')
        c.close()
    br.close()
print('ok   lesson headhunt: every check' if not bad else f'FAIL lesson headhunt ({len(bad)})')
sys.exit(1 if bad else 0)
