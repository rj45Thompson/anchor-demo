# bloom: the shop and the hero picker keep their detail: little of the model area is burnt out to white.
import http.server, socketserver, threading, functools, pathlib, sys, io, tempfile
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parents[4]; TMP = pathlib.Path(tempfile.gettempdir())
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
def white(pg, box, name):   # share of pixels in the box with every channel >= 235, the HTML over it hidden
    png = pg.screenshot(); im = Image.open(io.BytesIO(png)).convert('RGB'); (TMP / f'bloom_{name}.png').write_bytes(png)
    px = list(im.crop(box).getdata()); return 100 * sum(min(c) >= 235 for c in px) / len(px)
def town(pg):
    for _ in range(12):
        if not pg.evaluate("document.querySelector('#lobby').hidden"): break
        pg.keyboard.press('KeyE'); pg.wait_for_timeout(1500)
    pg.wait_for_timeout(2000)
res = {}
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    def boot():
        pg = b.new_page(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True)
        pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/void-titan/?offline'); pg.wait_for_function('window.__sbfHub', timeout=60000); pg.wait_for_timeout(2500); town(pg); return pg
    pg = boot(); pg.evaluate("__sbfHub.open('armory')"); pg.wait_for_timeout(6000); res['shop'] = white(pg, (0, 60, 310, 340), 'shop'); pg.close()
    pg = boot(); pg.evaluate("__sbfHub.open('mirror')"); pg.wait_for_timeout(4000)
    for i in range(22):
        pg.wait_for_timeout(1300); res[f'hero{i}'] = white(pg, (260, 60, 480, 320), f'hero{i}'); pg.keyboard.press('ArrowRight')
    b.close()
bad = {k: round(v, 1) for k, v in res.items() if v > 2.0}
print(('FAIL burnt out (% white): ' + str(bad)) if bad else f'ok   worst is {max(res.values()):.1f}% white'); print({k: round(v, 1) for k, v in res.items()}); sys.exit(1 if bad else 0)
