# the title screen looks at the graphics card and says which setting it suggests: HIGH on a real card, LOW without one
import http.server, socketserver, threading, functools, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
def hint(args, **kw):
    with sync_playwright() as p:
        b = p.chromium.launch(args=args); pg = b.new_page(viewport={'width': 1280, 'height': 640}, **kw)
        pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/void-titan/?offline'); pg.wait_for_timeout(9000)
        t = pg.evaluate("(document.querySelector('#gfxHint')||{}).textContent||''"); b.close(); return t
good_card = hint(['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']); no_card = hint(['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
good = 'HIGH' in good_card and 'LOW' in no_card
print(('ok   ' if good else 'FAIL ') + f'with a graphics card: "{good_card}"; without one: "{no_card}"'); sys.exit(0 if good else 1)
