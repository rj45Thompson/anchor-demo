# Takes the two stills that cover the first second of Tide Pals (still-wide.webp 844x390, still-tall.webp 390x844): the game's own pool scene, same camera, no sign, no buttons (?still=1).
#   py -3 games/tidepals/tools/make-stills.py          writes into games/tidepals/ (each under 60 KB)
import functools, http.server, io, pathlib, socketserver, sys, threading
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[3]; OUT = pathlib.Path(__file__).resolve().parents[1]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, *a): pass
s = S(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=s.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
    for name, W, H in (('wide', 844, 390), ('tall', 390, 844)):
        ctx = b.new_context(viewport={'width': W, 'height': H}, has_touch=True, is_mobile=True, device_scale_factor=1)
        pg = ctx.new_page(); pg.goto(f'http://127.0.0.1:{s.server_address[1]}/games/tidepals/index.html?still=1', wait_until='domcontentloaded')
        pg.wait_for_function('window.__tpFirstFrame', timeout=60000); pg.wait_for_timeout(2500)      # the friends have settled in the pool
        png = pg.screenshot(); im = Image.open(io.BytesIO(png)).convert('RGB')
        for q in (80, 70, 60, 50, 40):
            buf = io.BytesIO(); im.save(buf, 'WEBP', quality=q, method=6)
            if len(buf.getvalue()) < 60000: break
        (OUT / f'still-{name}.webp').write_bytes(buf.getvalue()); print(name, im.size, 'quality', q, len(buf.getvalue()), 'bytes')
        ctx.close()
    b.close()
