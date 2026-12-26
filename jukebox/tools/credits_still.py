# The open Credits sheet (all songs, licence lines), upright or sideways: the sheet's own picture.   py -3 jukebox/tools/credits_still.py <checkout-root> <out.png> [portrait]   (browser turn)
import functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(sys.argv[1]); OUT = sys.argv[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.webp': 'image/webp', '.glb': 'model/gltf-binary'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
    portrait = 'portrait' in sys.argv
    pg = b.new_page(viewport={'width': 390, 'height': 844} if portrait else {'width': 844, 'height': 390})
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/jukebox/?wizard=off&backend=gl&stage=keep')
    pg.wait_for_function('window.jukebox && window.jukebox.bundle && document.querySelectorAll("#creditlist li").length > 5', timeout=120000)
    pg.evaluate('() => { document.body.classList.add("optsopen"); document.querySelector("details.credits").open = true; }')
    pg.wait_for_timeout(500)
    box = pg.evaluate('() => { const s = document.querySelector("details.credits .sheet"); const r = s.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, shown: getComputedStyle(s).display !== "none", scroll: s.scrollHeight, client: s.clientHeight }; }')
    print('sheet', box)
    pg.screenshot(path=OUT)                                   # what the player sees
    # the whole list: the sheet grown to its full height in a tall page so every line can be read
    pg.set_viewport_size({'width': 390 if portrait else 844, 'height': max(1400, int(box['scroll']) + 200)})
    pg.evaluate('() => { const s = document.querySelector("details.credits .sheet"); s.style.maxHeight = "none"; s.style.overflow = "visible"; }')
    pg.wait_for_timeout(400)
    pg.screenshot(path=OUT.replace('.png', '-full.png'))
    b.close()
