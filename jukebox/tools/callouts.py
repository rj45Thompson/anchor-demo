# Stills of the title card (count-in), a multiplier callout in play and the open credits, by STATE not by waiting.
# py -3 jukebox/tools/callouts.py <root-of-a-checkout> <out-prefix> [portrait]     (browser turn, software renderer)
import functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(sys.argv[1]); OUT = sys.argv[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.webp': 'image/webp', '.glb': 'model/gltf-binary'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
portrait = 'portrait' in sys.argv
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(viewport={'width': 390, 'height': 844} if portrait else {'width': 844, 'height': 390})
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/jukebox/?wizard=off&backend=gl&stage=keep')
    pg.wait_for_function('window.jukebox && window.jukebox.bundle && window.jukebox.backend', timeout=120000)
    pg.keyboard.press('KeyK'); pg.wait_for_function('!document.getElementById("demo").disabled', timeout=60000)
    pg.wait_for_function('window.jukebox.bandDone === true', timeout=300000)
    pg.evaluate('() => document.getElementById("demo").click()')   # the demo button sits behind Options on a sideways phone: press it as the game's own handler gets it
    pg.wait_for_function('!document.getElementById("titlecard").hidden', timeout=60000)
    # the title card at full strength (the state the animation holds from 0.45 s to 2.55 s), the count-in showing
    pg.evaluate('() => { const t = document.getElementById("titlecard"); t.style.animation = "none"; t.style.opacity = "1"; }')
    pg.wait_for_timeout(200)
    print('title card opacity', pg.evaluate('() => getComputedStyle(document.getElementById("titlecard")).opacity'), 'text', pg.evaluate('() => document.getElementById("titlecard").textContent'))
    pg.screenshot(path=f'{OUT}-titlecard.png')
    # a callout in PLAY (as the game puts it up, after the count-in, when the title card is gone): the title must not be on screen
    pg.wait_for_function('document.getElementById("titlecard").hidden && document.getElementById("countdown").hidden', timeout=60000)
    pg.evaluate('() => { const c = document.getElementById("callout"); c.textContent = "4x multiplier"; c.className = "callout level go"; document.body.classList.add("calling"); }')
    pg.wait_for_timeout(150)
    print('title card hidden in play:', pg.evaluate('() => document.getElementById("titlecard").hidden'), 'tags visible:', pg.evaluate('() => getComputedStyle(document.querySelector("#tags .tag") || document.body).opacity'))
    pg.screenshot(path=f'{OUT}-callout.png')
    b.close()
