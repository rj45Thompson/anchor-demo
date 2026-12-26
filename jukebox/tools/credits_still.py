# Still of the open Credits sheet, upright (narrowest format) or sideways.   py -3 jukebox/tools/credits_still.py <checkout-root> <out.png> [portrait]   (browser turn)
import functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(sys.argv[1]); OUT = sys.argv[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.webp': 'image/webp', '.glb': 'model/gltf-binary'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
    pg = b.new_page(viewport={'width': 390, 'height': 844} if 'portrait' in sys.argv else {'width': 844, 'height': 390})
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/jukebox/?wizard=off&backend=gl')
    pg.wait_for_function('window.jukebox && window.jukebox.bundle && document.querySelectorAll("#creditlist li").length > 5', timeout=120000)
    pg.evaluate('() => { const d = document.querySelector("details.credits"); d.open = true; d.scrollIntoView(); }')
    pg.wait_for_timeout(600)
    print('credit lines:', pg.evaluate('() => [...document.querySelectorAll("#creditlist li")].map(l => l.textContent).filter(t => /Steel|McCulloch|OpenGameArt/.test(t))'))
    pg.screenshot(path=OUT)
    b.close()
