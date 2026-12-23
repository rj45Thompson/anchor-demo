# py -3 brawler/super/tests/play.py <outdir> [auto]: loads the grey-box at 844x390 touch, lets the test driver play, saves frames + results
import http.server, functools, os, sys, threading, time, json
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..')); OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True)
AUTO = sys.argv[2] if len(sys.argv) > 2 else 'reader'
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--autoplay-policy=no-user-gesture-required'])
    VID = os.environ.get('VIDEO')
    ctx = b.new_context(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True, **({'record_video_dir': VID, 'record_video_size': {'width': 844, 'height': 390}} if VID else {}))
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.on('response', lambda r: errs.append('404 ' + r.url) if r.status == 404 else None)
    pg.goto(f'http://127.0.0.1:{port}/brawler/super/index.html?auto={AUTO}&seed=5')
    t0 = time.time(); shots = 0
    while time.time() - t0 < 24:
        time.sleep(1.5); pg.screenshot(path=f'{OUT}/f{shots:02d}.png'); shots += 1
        r = pg.evaluate('window.__result || null')
        if r: print('result', json.dumps(r)); break
    fps = pg.evaluate('new Promise(r=>{let n=0,t=performance.now();function f(){n++;if(performance.now()-t>2000)r(n/2);else requestAnimationFrame(f)}f()})')
    print('fps', fps, 'errors', errs); ctx.close(); b.close()
