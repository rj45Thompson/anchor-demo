# The arcade hall's review items, one case each: py -3 polish/week/checks/arcade_hall.py fullscreen|games-close|note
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
        pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/arcade/?offline'); pg.wait_for_selector('#load', state='detached', timeout=90000); pg.wait_for_timeout(4000)
        if case == 'fullscreen':   # the full-screen offer does not lie over Boss Ripper's sign
            r = pg.evaluate("""() => { const t = [...document.querySelectorAll('body *')].find(e => !e.children.length && /TAP FOR FULL SCREEN/i.test(e.textContent) && e.getClientRects().length);
              if (!t) return 'no offer shown'; const a = t.getBoundingClientRect(), s = document.querySelector('.hlabel[data-cab=bossripper]').getBoundingClientRect();
              return a.left < s.right && a.right > s.left && a.top < s.bottom && a.bottom > s.top ? 'covers the sign' : 'clear' }""")
            if r != 'clear': bad.append(f'{w}x{h}: {r}')
        elif case == 'games-close':   # GAMES opens with a way out on screen, without scrolling
            pg.evaluate("document.querySelector('#hubGames').click()"); pg.wait_for_timeout(900)
            ok = pg.evaluate("""() => [...document.querySelectorAll('#arcMenu button')].filter(e => /RESUME|CLOSE|BACK|✕/i.test(e.textContent + (e.ariaLabel || '')) && !e.dataset.cab).some(e => {
              const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; return r.width && document.elementFromPoint(x, y) === e })""")
            if not ok: bad.append(f'{w}x{h}: no RESUME or close button on screen after GAMES')
        elif case == 'note':   # the offline invite message is player wording, on a backing that reads over the hall
            pg.evaluate("document.querySelector('#lInvite').click()"); pg.wait_for_timeout(700)
            r = pg.evaluate("""() => { const n = document.querySelector('#lNote'); let e = n; while (e.children.length === 1 && e.firstElementChild.textContent === n.textContent) e = e.firstElementChild;
              return [n.textContent, getComputedStyle(e).backgroundColor] }""")
            if re.search(r'server|hub', r[0], re.I) or r[1] in ('rgba(0, 0, 0, 0)', 'transparent'): bad.append(f'{w}x{h}: "{r[0]}" on {r[1]}')
        c.close()
    b.close()
print(('FAIL ' + '; '.join(bad)) if bad else 'ok   ' + case); sys.exit(1 if bad else 0)
