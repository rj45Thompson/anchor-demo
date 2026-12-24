"""The page plays one real super slam by itself: __slam.superRally() -> jump, contact, ball into the sand, a point. py -3 volley/tests/superrally.py"""
import functools, http.server, os, socket, sys, threading, time
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
s = socket.socket(); s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]; s.close()
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
Quiet.extensions_map = {**Quiet.extensions_map, '.js': 'text/javascript'}
srv = http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--ignore-gpu-blocklist', '--use-angle=d3d11'])
    p = br.new_context(viewport={'width': 844, 'height': 390}).new_page(); errs = []
    p.add_init_script('window.__slamTest = true'); p.on('pageerror', lambda e: errs.append(str(e)))
    p.goto(f'http://127.0.0.1:{port}/volley/'); p.wait_for_function("window.__slam && window.__slam.screen === 'title'", timeout=40000)
    def press(label):
        b = next(x for x in p.evaluate('window.__slam.buttons()') if x['label'] == label)
        p.mouse.click(b['x'] + b['w'] / 2, b['y'] + b['h'] / 2); time.sleep(0.4)
    press('PLAY'); press('QUICK MATCH'); press('EASY')
    p.wait_for_function("window.__slam.screen === 'play'", timeout=20000)
    p.evaluate("(() => { const s = window.__slam; s.log = []; const m = () => s.m; window.__t0 = m().t; window.__seen = []; const orig = Array.prototype.push; })()")
    p.evaluate("window.__slam.superRally()")
    t0 = time.time(); res = None
    while time.time() - t0 < 25:
        res = p.evaluate("(() => { const m = window.__slam.m; return {score: m.score.slice(), sup: m.ball.sup, phase: m.phase, y: m.ball.y, jump: m.players.some(q => q.state === 'jump')}; })()")
        if res['score'][0] + res['score'][1] > 0: break
        time.sleep(0.2)
    ok = res['score'][0] == 1 and not errs
    print(('ok   ' if ok else 'FAIL ') + f'one real super slam ends in a point for the slammer {res} errors {errs[:2]}')
    br.close(); sys.exit(0 if ok else 1)
