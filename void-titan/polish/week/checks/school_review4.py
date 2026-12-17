# The school's fourth review, one case each: py -3 polish/week/checks/school_review4.py next|board|puppy
import http.server, socketserver, threading, functools, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]; case = sys.argv[1]
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{srv.server_address[1]}/school/lessons/'; bad = []
def low(pg, sel):   # scroll the way a thumb does: only until the control is at the bottom of the screen
    pg.evaluate("(s) => scrollTo(0, document.querySelector(s).getBoundingClientRect().bottom + scrollY - innerHeight + 8)", sel); pg.wait_for_timeout(500)
def seen(pg, sel):
    return pg.evaluate("(s) => { const r = document.querySelector(s).getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), innerHeight] }", sel)
with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True, reduced_motion='reduce'); pg = c.new_page()
    if case == 'next':   # Bug detective: after the right tap, "Next one" is on screen (it came up below the fold, so nothing seemed to happen)
        pg.goto(url + 'fly/'); pg.wait_for_timeout(500)
        pg.evaluate("() => scrollTo(0, document.querySelector('#ask').getBoundingClientRect().top + scrollY - 8)"); pg.wait_for_timeout(300)
        pg.tap('#cols button[data-i="1"]'); pg.wait_for_timeout(900)
        t, bt, h = seen(pg, '#next')
        if t < 0 or bt > h: bad.append(f'Next one is at {t}..{bt} on a {h} px screen after the right answer')
    elif case == 'board':   # the robot you give a rule to runs on screen
        pg.goto(url + 'arena/'); pg.wait_for_timeout(500); low(pg, '#rules button:last-child'); pg.tap('#rules [data-rule=right]'); pg.wait_for_timeout(700)
        t, bt, h = seen(pg, '#board')
        if t < -2 or bt > h + 2: bad.append(f'the board is at {t}..{bt} on a {h} px screen while the robot runs')
    else:   # "how far apart they are on the map above": both words are on that map
        pg.goto(url + 'vecscope/'); pg.wait_for_timeout(500)
        for pair in ('kitten,puppy', 'kitten,pizza', 'kitten,bus'):
            pg.tap(f'[data-pair="{pair}"]'); pg.wait_for_timeout(200)
            on = pg.locator('#map b').all_text_contents()
            for w in pair.split(','):
                if on.count(w) != 1: bad.append(f'{w} is on the map {on.count(w)} times after tapping {pair}')
    b.close()
print(('FAIL ' + '; '.join(bad)) if bad else 'ok   ' + case); sys.exit(1 if bad else 0)
