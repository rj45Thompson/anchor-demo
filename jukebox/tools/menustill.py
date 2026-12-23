# The menu on a first load: a still of the stage at once, then the 3D stage once it is built.  py -3 jukebox/tools/menustill.py <outprefix> [portrait]   (GPU turn)
import functools, http.server, pathlib, sys, threading, time
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]; PRE = sys.argv[1]; PORT = 'portrait' in sys.argv
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.webp': 'image/webp', '.glb': 'model/gltf-binary'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    pg = b.new_page(viewport={'width': 390, 'height': 844} if PORT else {'width': 844, 'height': 390}); t0 = time.time()
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/jukebox/?wizard=off', wait_until='commit')
    pg.wait_for_function('window.jukebox && window.jukebox.bundle', timeout=60000); pg.wait_for_timeout(1200)
    print('early: stage', pg.evaluate('!!window.jukebox.stage'), 'pic shown', pg.evaluate('!document.getElementById("pic").hidden'), round(time.time() - t0, 1), 's')
    pg.screenshot(path=f'{PRE}-1-early.png')
    pg.wait_for_function('window.jukebox.bandDone === true', timeout=120000); pg.wait_for_timeout(1500)
    print('late: stage', pg.evaluate('!!window.jukebox.stage'), 'pic hidden', pg.evaluate('document.getElementById("pic").hidden'), round(time.time() - t0, 1), 's')
    pg.screenshot(path=f'{PRE}-2-late.png'); b.close()
