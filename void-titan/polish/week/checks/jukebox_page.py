# Juke Box Legend's review items, one case each: py -3 polish/week/checks/jukebox_page.py brand|offer|keys|taps
import http.server, socketserver, threading, functools, pathlib, sys, re
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]; case = sys.argv[1]
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
bad = []
sizes = {'brand': ((844, 390, True), (1280, 640, False)), 'offer': ((412, 800, True),), 'keys': ((844, 390, True),), 'taps': ((844, 390, True), (412, 800, True))}[case]
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    for w, h, t in sizes:
        c = b.new_context(viewport={'width': w, 'height': h}, has_touch=t, is_mobile=t); pg = c.new_page()
        pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/jukebox/'); pg.wait_for_timeout(8000)
        if case == 'brand':   # the shell's BACK does not lie on the game's name
            r = pg.evaluate("""() => { const a = document.querySelector('#fsBack'), s = document.querySelector('#join .brand'); if (!a || !a.checkVisibility() || !s.checkVisibility()) return 0;
              const x = a.getBoundingClientRect(), y = s.getBoundingClientRect(); return Math.max(0, Math.min(x.right, y.right) - Math.max(x.left, y.left)) * Math.max(0, Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top)) }""")
            if r: bad.append(f'{w}x{h}: BACK covers {round(r)} px2 of the title')
        elif case == 'offer':   # the full-screen offer lies on none of the menu's buttons
            r = pg.evaluate("""() => { const o = [...document.querySelectorAll('body *')].find(e => !e.children.length && /TAP FOR FULL SCREEN/i.test(e.textContent) && e.checkVisibility()); if (!o) return [];
              const x = o.getBoundingClientRect(); return [...document.querySelectorAll('#join button, #join select')].filter(e => e !== o && e.checkVisibility()).filter(e => { const y = e.getBoundingClientRect(); return x.left < y.right && x.right > y.left && x.top < y.bottom && x.bottom > y.top }).map(e => e.innerText || e.id) }""")
            if r: bad.append(f'{w}x{h}: TAP FOR FULL SCREEN lies on {r}')
        elif case == 'keys':   # a phone is not told about Esc, Space or letter keys
            txt = [pg.inner_text('#infocard')]
            pg.click('#maction'); pg.wait_for_timeout(5000); pg.keyboard.press('Escape'); pg.wait_for_timeout(1200)
            txt.append(pg.inner_text('body'))
            for s in txt:
                for m in re.findall(r'A S D F G|Space for star|Esc or P', s): bad.append(f'phone shows "{m}"')
        elif case == 'taps':   # the mode buttons are big enough for a thumb
            r = pg.evaluate("() => [...document.querySelectorAll('#modes button, #modes a')].filter(e => e.checkVisibility()).map(e => Math.round(e.getBoundingClientRect().height))")
            if not r or min(r) < 40: bad.append(f'{w}x{h}: mode buttons are {sorted(set(r))} px tall, want 40')
        c.close()
    b.close()
print(('FAIL ' + '; '.join(bad)) if bad else 'ok   ' + case); sys.exit(1 if bad else 0)
