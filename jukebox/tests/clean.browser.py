# ?clean=1: the plates, buttons and hint panels are hidden and the autoplay demo starts by itself.   py -3 jukebox/tests/clean.browser.py   (browser turn)
import functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.webp': 'image/webp', '.glb': 'model/gltf-binary'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
res = []; chk = lambda n, ok, d='': (res.append(ok), print(('ok   ' if ok else 'FAIL ') + n, d))
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(viewport={'width': 844, 'height': 390}); pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/jukebox/?clean=1&wizard=off&backend=gl&stage=keep')
    pg.wait_for_function('window.jukebox && window.jukebox.running === true', timeout=120000); pg.wait_for_timeout(5000)
    chk('the demo started by itself', pg.evaluate('window.jukebox.demo === true'))
    chk('notes are running', pg.evaluate('window.jukebox.audio && window.jukebox.audio.now() > 0'))
    hidden = pg.evaluate('["#hudseats", ".hudbtns", "#titlecard", "#callout", "#latejoin", "#soundgate", "#lyric", "#countdown"].filter((q) => { const e = document.querySelector(q); return e && getComputedStyle(e).display !== "none"; })')
    chk('plates, buttons and hint panels are hidden', hidden == [], str(hidden))
    b.close()
print(f'clean: {len(res)} checks, {res.count(False)} failed.'); sys.exit(1 if False in res else 0)
