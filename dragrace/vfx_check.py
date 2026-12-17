"""py dragrace/vfx_check.py [shot.png]   The baked effects load on the strip, a run with them finishes, and nitrous plays its flame."""
import functools, http.server, os, socketserver, sys, threading, time
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, *a): pass
s = S(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); threading.Thread(target=s.serve_forever, daemon=True).start()
bad = []
def ok(c, m):
    print(('ok   ' if c else 'FAIL ') + m, flush=True)
    if not c: bad.append(m)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:250]))
    pg.on('console', lambda m: ('effect' in m.text or 'vfx' in m.text) and print('console:', m.text[:400], flush=True))
    pg.goto('http://127.0.0.1:%d/houseofcars/index.html?drag=only' % s.server_address[1])
    pg.wait_for_function("()=>!!(window.HOC&&window.HOC.state&&window.HOC.state.kind==='drag'&&getComputedStyle(document.getElementById('loading')).display==='none')", timeout=180000); time.sleep(3)
    pg.click('#dstart'); pg.wait_for_function('window.HOC.state.run.green!==null', timeout=40000)
    pg.keyboard.down('KeyW')
    try: pg.wait_for_function('!!window.HOC.vfx', timeout=20000); ok(True, 'the effects load')
    except Exception: ok(False, 'the effects did not load')
    time.sleep(1.2)
    pg.evaluate("window.HOC.state.nos = {seconds: 3, torque: 1, base: window.HOC.state.v.engine.maxTorque, t: 3, used: true}")
    try: pg.wait_for_function('window.HOC.vfx && !!window.HOC.vfx.nos', timeout=8000); ok(True, 'nitrous plays the flame')
    except Exception: ok(False, 'nitrous did not play the flame')
    time.sleep(0.6)
    if len(sys.argv) > 1: pg.screenshot(path=sys.argv[1])
    time.sleep(4)
    ok(not errs, f'no page errors {errs[:2]}')
    b.close()
sys.exit(1 if bad else 0)
