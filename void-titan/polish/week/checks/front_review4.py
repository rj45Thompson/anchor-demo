# The front page's fourth review, one item per argument: map (a node tapped a second time, after scrolling back up, still goes
# to its section), enter (Enter in an empty filter opens nothing), md (no link hands a phone a raw .md file).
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
    if what == 'map':
        for w, h, phone in ((412, 800, True), (1280, 640, False)):
            c = b.new_context(viewport={'width': w, 'height': h}, has_touch=phone, is_mobile=phone, reduced_motion='reduce')
            pg = c.new_page(); pg.goto(u + '#top'); pg.wait_for_timeout(1500)
            def press():
                pg.evaluate("document.body.classList.remove('menuOpen');document.documentElement.style.scrollBehavior='auto';document.querySelector('#map').scrollIntoView({block:'center'})"); pg.wait_for_timeout(500)
                n = pg.evaluate("document.querySelector('#map').mapNodes().filter(n=>n.kind=='h').sort((a,b)=>a.z-b.z)[0]")
                pg.touchscreen.tap(n['x'], n['y']) if phone else pg.mouse.click(n['x'], n['y'])
                pg.wait_for_timeout(1800)
                return n['href'], pg.evaluate("h=>Math.round(document.querySelector(h).getBoundingClientRect().top)", n['href'])
            href, t = press(); ok(f'{w}: first press goes to {href}', abs(t) < 150, t)
            href, t = press(); ok(f'{w}: the same node goes to {href} again after scrolling back', abs(t) < 150, t)
            c.close()
    elif what == 'enter':
        for typed in ('', '   '):
            pg = page(1280, 640, False); before = pg.url
            pg.fill('#filter', typed); pg.press('#filter', 'Enter'); pg.wait_for_timeout(1500)
            ok(f'Enter with {typed!r} in the filter opens nothing', pg.url == before, pg.url); pg.close()
    else:
        pg = page(412, 800, True)
        raw = pg.evaluate("[...new Set([...document.querySelectorAll('a[href]')].map(a=>a.href))]")
        raw = [l for l in raw if l.startswith(u) and urllib.parse.urlparse(l).path.endswith('.md')]
        ok('no link hands the browser a raw .md file', not raw, raw)
sys.exit(1 if bad else 0)
