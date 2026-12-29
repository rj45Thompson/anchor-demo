"""B88 (browser) lobby rooms at 844x390:
 B88 the way-out button '<- ARCADE' of the Puzzle and the Camera room is light text on its dark plate (not dark magenta);
   py -3 arcade/checks_lobbyfix.py [tag]"""
import functools, http.server, io, time, pathlib, socketserver, sys, threading
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parents[1]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
    def do_GET(self):
        if 'art/sand.webp' in self.path or 'art/sea.webp' in self.path: time.sleep(2.5)      # the party room's pictures arrive late: the sky must not wait for them
        super().do_GET()
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, *a): pass
s = S(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=s.serve_forever, daemon=True).start()
bad = []
def ok(n, g, i=''):
    print(('ok   ' if g else 'FAIL ') + n, i)
    if not g: bad.append(n)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
    for room in ('puzzle', 'camera'):
        ctx = b.new_context(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True); pg = ctx.new_page()
        pg.goto(f'http://127.0.0.1:{s.server_address[1]}/{room}/', wait_until='domcontentloaded'); pg.wait_for_timeout(3500)
        c = pg.evaluate("(()=>{const a=document.getElementById('toArcade');const m=/rgb\\((\\d+), (\\d+), (\\d+)/.exec(getComputedStyle(a).color);return [+m[1],+m[2],+m[3]]})()")
        ok(f'{room} room: the ARCADE way-out is light text (colour {c}, brightness {sum(c)/3:.0f} of 255, needs 180 or more)', sum(c) / 3 >= 180); ctx.close()
    b.close()
if bad: print('FAILED', len(bad)); sys.exit(1)
print('PASS lobbyfix')
