# all of Mick's goods on one picture, lit warm: top row shop size, bottom row 64 px. py -3 brawler/tests/goodsheet.py <out.png>
import sys, os, http.server, functools, socket, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', args=['--use-gl=angle']); page = b.new_page(viewport={'width': 1200, 'height': 400})
    errs = []; page.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None); page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(f'http://127.0.0.1:{PORT}/brawler/tests/goodsheet.html' + ('?glb=1' if os.environ.get('GLB') else '')); page.wait_for_function('window.done === true', timeout=30000)
    page.locator('canvas').screenshot(path=os.path.abspath(sys.argv[1])); b.close()
print('errors', errs)
