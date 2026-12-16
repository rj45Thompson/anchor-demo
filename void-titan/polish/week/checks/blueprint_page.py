# The Blueprint page's review items, one case each: py -3 polish/week/checks/blueprint_page.py back|offer|title|doc
import http.server, socketserver, threading, functools, pathlib, sys, re
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]; case = sys.argv[1]
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
bad = []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    for w, h in ((844, 390), (412, 800)):
        c = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True); pg = c.new_page()
        pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/shatterbelt/blueprint.html'); pg.wait_for_timeout(5000)
        if case == 'back':   # the shell's BACK does not lie on the page's own home link
            r = pg.evaluate("""() => { const t = [...document.querySelectorAll('body *')].find(e => !e.children.length && /^\\W*BACK$/.test(e.textContent.trim()) && e.getClientRects().length), h = document.querySelector('.top .home');
              if (!t || !h || !h.getClientRects().length) return 'clear'; const a = t.getBoundingClientRect(), s = h.getBoundingClientRect();
              return a.left < s.right && a.right > s.left && a.top < s.bottom && a.bottom > s.top ? 'BACK lies on All projects' : 'clear' }""")
            if r != 'clear': bad.append(f'{w}x{h}: {r}')
        elif case == 'offer':   # while playing, the full-screen offer is not over the game or the graph
            pg.frames[1].click('#playBtn'); pg.wait_for_timeout(2500)
            r = pg.evaluate("""() => [...document.querySelectorAll('body *')].some(e => { if (e.children.length || !/TAP FOR FULL SCREEN/i.test(e.textContent) || !e.getClientRects().length || getComputedStyle(e).visibility == 'hidden') return false;
              return e.getBoundingClientRect().bottom > document.querySelector('.split').getBoundingClientRect().top + 2 })""")
            if r: bad.append(f'{w}x{h}: TAP FOR FULL SCREEN lies over the panes in play')
        elif case == 'title':   # the page's name is not cut to "Shatter..."
            r = pg.evaluate("() => { const e = document.querySelector('.top h1'); return [e.scrollWidth, e.clientWidth] }")
            if r[0] > r[1] + 1: bad.append(f'{w}x{h}: title needs {r[0]}px, gets {r[1]}px')
        elif case == 'doc':   # CODE's description is sentences, not two comment lines run together
            pg.click('#codeBtn'); pg.wait_for_timeout(700); t = pg.text_content('#codeDoc')
            if not t or re.search(r'main loop One', t): bad.append(f'{w}x{h}: "{t}"')
        c.close()
    b.close()
print(('FAIL ' + '; '.join(bad)) if bad else 'ok   ' + case); sys.exit(1 if bad else 0)
