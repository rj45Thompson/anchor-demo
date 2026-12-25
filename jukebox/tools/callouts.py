# Stills of the title card (count-in) and a multiplier callout, for a before/after of the page filters.
# py -3 jukebox/tools/callouts.py <root-of-a-checkout> <out-prefix> [portrait]     (browser turn, software renderer)
import functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(sys.argv[1]); OUT = sys.argv[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.webp': 'image/webp', '.glb': 'model/gltf-binary'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(viewport={'width': 390, 'height': 844} if 'portrait' in sys.argv else {'width': 844, 'height': 390})
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/jukebox/?wizard=off&backend=gl&stage=keep')
    pg.wait_for_function('window.jukebox && window.jukebox.bundle && window.jukebox.backend', timeout=120000)
    pg.keyboard.press('KeyK'); pg.wait_for_function('!document.getElementById("demo").disabled', timeout=60000)
    pg.wait_for_function('window.jukebox.bandDone === true', timeout=300000)
    pg.evaluate('document.getElementById("demo").click()')
    pg.wait_for_function('!document.getElementById("titlecard").hidden', timeout=60000); pg.wait_for_timeout(450)
    pg.screenshot(path=f'{OUT}-titlecard.png')
    # a multiplier callout, put up the way the game does (text + classes), caught just after its punch-in
    pg.evaluate('''() => { const c = document.getElementById("callout"); c.textContent = "4x multiplier"; c.className = "callout level go"; }''')
    pg.wait_for_timeout(260)
    pg.screenshot(path=f'{OUT}-callout.png')
    b.close()
