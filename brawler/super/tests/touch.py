# py -3 brawler/super/tests/touch.py <outdir>: real touch path: START, tap punches, result screen, AGAIN, portrait prompt
import http.server, functools, os, sys, threading, time, random
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..')); OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
errs = []; BTNS = [(548 + c * 92 + 42, 196 + r * 92 + 42) for r in range(2) for c in range(3)]
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True); pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.on('response', lambda r: errs.append('404 ' + r.url) if r.status == 404 else None)
    pg.goto(f'http://127.0.0.1:{port}/brawler/super/index.html'); time.sleep(1); pg.screenshot(path=f'{OUT}/1_title.png')
    for rnd in range(2):
        pg.touchscreen.tap(422, 324); time.sleep(0.5)
        t0 = time.time(); n = 0
        while time.time() - t0 < 30 and not pg.evaluate('!window.__running && window.__result && window.__done === undefined ? (window.__done = 1, true) : false') :
            time.sleep(0.9); x, y = random.choice(BTNS); pg.touchscreen.tap(x, y); n += 1
            if n == 3 and rnd == 0: pg.screenshot(path=f'{OUT}/2_play.png')
            if not pg.evaluate('window.__running'): break
        time.sleep(0.8); pg.screenshot(path=f'{OUT}/3_result{rnd}.png'); print('round', rnd, 'taps', n, pg.evaluate('JSON.stringify(window.__result)')); pg.evaluate('window.__done = undefined')
    pg.set_viewport_size({'width': 390, 'height': 844}); time.sleep(0.4); pg.screenshot(path=f'{OUT}/4_portrait.png')
    print('errors', errs); b.close()
