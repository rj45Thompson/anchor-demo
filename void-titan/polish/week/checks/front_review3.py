# The front page's third review, one item per argument: paper (every link to a page of this site is a file the site has;
# WHITEPAPER.html was a 404), pconly (a phone is not offered a Play button for a game that refuses phones),
# taps (the links under a card are 40 px under a finger).
import http.server, socketserver, threading, functools, pathlib, sys, os, urllib.parse
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
socketserver.ThreadingTCPServer.handle_error = lambda *a: None
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
u = f'http://127.0.0.1:{srv.server_address[1]}/'
what = sys.argv[1]; bad = []
def ok(name, good, info=''):
    print(('ok   ' if good else 'FAIL ') + name + (' ' + str(info) if info != '' else ''))
    if not good: bad.append(name)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    def page(w, h, phone):
        pg = b.new_page(viewport={'width': w, 'height': h}, has_touch=phone, is_mobile=phone)
        pg.goto(u + '#top'); pg.wait_for_timeout(1500); return pg
    if what == 'paper':
        pg = page(1280, 640, False)
        missing = []
        for l in pg.evaluate("[...new Set([...document.querySelectorAll('a[href]')].map(a=>a.href))]"):
            if l.startswith(u):
                f = ROOT / urllib.parse.unquote(urllib.parse.urlparse(l).path.lstrip('/'))
                if not (f / 'index.html' if f.is_dir() else f).exists(): missing.append(l[len(u):])
        ok('every link into the site is a file it has', not missing, missing)
    elif what == 'pconly':
        vis = "(()=>{const s=document.querySelector('#starfighter');return [[...s.querySelectorAll('a[href*=\"at=starfighter\"].go')].filter(e=>e.getClientRects().length).length,s.innerText]})()"
        for w, h in ((844, 390), (412, 800)):
            pg = page(w, h, True); n, t = pg.evaluate(vis)
            ok(f'{w}: no Play button for Star Fighter on a phone', n == 0); ok(f'{w}: the card says to play it on a computer', 'Play it on a computer' in t); pg.close()
        pg = page(1280, 640, False); n, t = pg.evaluate(vis)
        ok('desktop keeps Play Star Fighter', n == 1); ok('desktop does not say to use a computer', 'Play it on a computer' not in t)
    else:
        for w, h in ((844, 390), (412, 800)):
            pg = page(w, h, True)
            small = pg.evaluate("[...document.querySelectorAll('main .links a')].filter(e=>e.getClientRects().length&&e.getBoundingClientRect().height<39.5).map(e=>e.textContent.trim()+' '+Math.round(e.getBoundingClientRect().height))")
            ok(f'{w}: every link under a card is 40 px tall under a finger', not small, small[:6]); pg.close()
sys.exit(1 if bad else 0)
