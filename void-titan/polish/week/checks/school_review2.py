# The school's second review, one case each: py -3 polish/week/checks/school_review2.py keys|esc|first
import http.server, socketserver, threading, functools, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]; case = sys.argv[1]
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{srv.server_address[1]}/'; bad = []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1280, 'height': 640})
    if case == 'first':   # a first visit shows one card, not the welcome lying on the profile form
        pg.goto(url + 'school/')
        pg.wait_for_function('window.__arcade', timeout=60000); pg.wait_for_timeout(1500)
        r = pg.evaluate("() => ['#schoolIntro', '#profile'].filter(s => { const e = document.querySelector(s); return !e.hidden && e.getClientRects().length })")
        if len(r) > 1: bad.append(f'open at once: {r}')
        elif not r: bad.append('no card at all on a first visit')
        elif r == ['#profile']:   # and the welcome still comes, once the profile is made
            pg.fill('#lName', 'Ann'); pg.press('#lName', 'Enter'); pg.wait_for_timeout(1200)
            if not pg.is_hidden('#profile'): bad.append('Enter did not save the profile')
            elif pg.is_hidden('#schoolIntro'): bad.append('the welcome never came after the profile')
    else:
        pg.goto(url + 'shatterbelt/blueprint.html'); pg.wait_for_function('window.__blueprint && window.__blueprint.watching', timeout=60000)
        f = pg.frames[1]; f.click('#playBtn'); pg.wait_for_timeout(800)
        where = "() => document.activeElement && (document.activeElement.id || document.activeElement.tagName)"
        if case == 'keys':   # after a button or a box on the graph side, the keyboard still flies the ship
            for name, act in (('FIT', lambda: pg.click('#fit')), ('FOLLOW', lambda: pg.click('#follow')), ('CODE', lambda: pg.click('#codeBtn')), ('close', lambda: pg.click('#codeX'))):
                f.evaluate('() => window.focus()'); pg.evaluate("() => document.querySelector('#game').focus()")
                act(); pg.wait_for_timeout(300); a = pg.evaluate(where)
                if a != 'game': bad.append(f'after {name} the keys go to {a}')
            pg.click('#fit'); pg.wait_for_timeout(300)
            bb = pg.locator('#bp .node .head').first.bounding_box(); pg.mouse.click(bb['x'] + bb['width'] * .8, bb['y'] + bb['height'] * .5); pg.wait_for_timeout(300)
            if not pg.evaluate('window.__blueprint.selected'): bad.append('a click on a box selected nothing')
            elif pg.evaluate(where) != 'game': bad.append(f'after a box the keys go to {pg.evaluate(where)}')
        elif case == 'esc':   # Esc shuts the code panel
            pg.click('#codeBtn'); pg.wait_for_timeout(300)
            pg.evaluate('() => document.activeElement.blur()'); pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
            if not pg.is_hidden('#code'): bad.append('Esc from the page left the code open')
            pg.click('#codeBtn') if pg.is_hidden('#code') else None; pg.wait_for_timeout(300)
            f.evaluate('() => window.focus()'); pg.evaluate("() => document.querySelector('#game').focus()"); pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
            if not pg.is_hidden('#code'): bad.append('Esc from the game left the code open')
    b.close()
print(('FAIL ' + '; '.join(bad)) if bad else 'ok   ' + case); sys.exit(1 if bad else 0)
