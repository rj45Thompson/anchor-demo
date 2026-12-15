# arcade-odds (Shatterbelt): on a phone held sideways PLAY is on the first screen and no keyboard keys are listed.
import http.server, socketserver, threading, functools, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True)
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/shatterbelt/'); pg.wait_for_selector('#playBtn', state='visible', timeout=60000); pg.wait_for_timeout(1500)
    bottom = pg.evaluate("Math.round(document.querySelector('#playBtn').getBoundingClientRect().bottom)")
    text = pg.inner_text('body'); keys = [k for k in ('WASD', 'Space to fire', 'Keyboard', 'Shift', 'Esc') if k in text]
    pg.screenshot(path=str(pathlib.Path(__import__('tempfile').gettempdir()) / 'shatter_phone.png'))
    b.close()
good = bottom <= 390 and not keys
print(('ok   ' if good else 'FAIL ') + f'PLAY ends at {bottom} of 390; key names shown: {keys}'); sys.exit(0 if good else 1)
