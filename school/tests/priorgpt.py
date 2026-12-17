# Lesson 1 played on a desktop and two phone shapes: the three guesses can be finished, the machine writes, every link of ours exists.
#   py -3 school/tests/priorgpt.py [screenshot-folder]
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
ok("url: '../school/lessons/priorgpt/'" in (ROOT / 'arcade/school.js').read_text(encoding='utf-8'), 'the PriorGPT machine opens the lesson')
with sync_playwright() as p:
    br = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True)
    for tag, w, h, touch in (('desk', 1280, 720, False), ('land', 915, 412, True), ('up', 412, 915, True)):
        c = br.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch); pg = c.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        press = (lambda l: l.tap()) if touch else (lambda l: l.click())
        pg.goto(BASE + 'school/lessons/priorgpt/')
        pg.wait_for_selector('#choices button', timeout=20000)
        if SHOTS: pg.wait_for_timeout(500); pg.screenshot(path=str(SHOTS / f'lesson_{tag}_0.png'))
        ok(not pg.locator('#next').is_visible(), f'{tag}: Next one waits until a word is picked')
        for n in range(3):
            ok(pg.locator('#choices button').count() == 3, f'{tag}: round {n + 1} offers three words')
            press(pg.locator('#choices button').first)
            ok(pg.locator('#choices button.right').count() == 1 and pg.locator('#bars .bar').count() >= 3, f'{tag}: round {n + 1} shows the answer and the counts')
            if n == 0 and SHOTS:
                pg.locator('#try').scroll_into_view_if_needed(); pg.wait_for_timeout(400); pg.screenshot(path=str(SHOTS / f'lesson_{tag}_1.png'))
            if n < 2: press(pg.locator('#next'))
        ok(pg.locator('#dots i.on').count() == 3, f'{tag}: the challenge can be finished')
        # play-test 12-17: the closing line used to be added to the sentence that introduces the chart, so it stood between the colon and the bars
        ok('whole trick' not in pg.inner_text('#said'), f'{tag}: nothing comes between the answer line and its chart')
        ok(pg.evaluate("(()=>{const w=document.querySelector('#won'),b=document.querySelector('#bars');return !!w&&w.textContent.includes('whole trick')&&!!(b.compareDocumentPosition(w)&4)&&!w.hidden})()"), f'{tag}: the closing line comes after the chart')
        # play-test 12-17: the real demo has no way back of its own, and pulls 19 MB
        demo = pg.locator('a.btn[href$="/priorgpt/"]').last
        ok('19 MB' in demo.inner_text(), f'{tag}: the button says how big the demo is before it loads')
        press(demo)
        pg.wait_for_selector('#toLesson', timeout=5000)
        ok(pg.url.endswith('school/lessons/priorgpt/'), f'{tag}: the demo opens with the lesson still under it')
        g = pg.evaluate("(()=>{const b=document.querySelector('#toLesson').getBoundingClientRect(),f=document.querySelector('#demoView iframe').getBoundingClientRect();return [b.width>=44&&b.height>=44,b.bottom<=f.top+1,f.height>innerHeight*.7]})()")
        ok(all(g), f'{tag}: the way back is a real button above the demo, not over it {g}')
        if SHOTS: pg.wait_for_timeout(2500); pg.screenshot(path=str(SHOTS / f'lesson_{tag}_3.png'))
        press(pg.locator('#toLesson'))
        ok(not pg.locator('#demoView').count() and pg.locator('#dots i.on').count() == 3, f'{tag}: one tap is back in the lesson, where it was left')
        pg.locator('#mem').fill('6'); press(pg.locator('#write')); pg.wait_for_timeout(3500)
        ok(len(pg.inner_text('#out')) > 120, f'{tag}: the machine writes')
        if SHOTS: pg.locator('#out').scroll_into_view_if_needed(); pg.wait_for_timeout(400); pg.screenshot(path=str(SHOTS / f'lesson_{tag}_2.png'))
        ok(pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), f'{tag}: nothing runs off the side')
        for href in pg.eval_on_selector_all('main a', "a => a.map(x => x.href)"):
            if href.startswith(BASE): ok((ROOT / href[len(BASE):] / 'index.html').exists(), f'{tag}: {href[len(BASE):]} exists')
        ok(not errs, f'{tag}: no page errors {errs}')
        c.close()
    br.close()
print('ok   lesson priorgpt: every check' if not bad else f'FAIL lesson priorgpt ({len(bad)})')
sys.exit(1 if bad else 0)
