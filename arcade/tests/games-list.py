# The hall's GAMES list on an upright phone: every game says what it is, 2048 is in the back room, and the last game played is offered first.
#   py -3 arcade/tests/games-list.py
import functools, http.server, pathlib, socketserver, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, *a): pass
s = S(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=s.serve_forever, daemon=True).start()
bad = []
def ok(c, m):
    print(('ok   ' if c else 'FAIL ') + m, flush=True)
    if not c: bad.append(m)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 412, 'height': 915}, has_touch=True, is_mobile=True)
    def games():
        pg.goto(f'http://127.0.0.1:{s.server_address[1]}/arcade/?offline')
        pg.wait_for_function('window.__arcade&&__arcade.timing.ms!==null', timeout=90000)
        pg.evaluate("(()=>{const p=document.querySelector('#profile');if(p&&!p.hidden)document.querySelector('#pfGo').click()})()"); pg.wait_for_timeout(1500)
        pg.evaluate("document.querySelector('#hubGames').click()"); pg.wait_for_timeout(500)
    games()
    bare = pg.evaluate("""[...document.querySelectorAll('#amList button[data-cab], #amBack button[data-cab]')].filter(b=>b.dataset.cab!=='school'&&!b.querySelector('small')).map(b=>b.dataset.cab)""")
    ok(not bare, f'every game in the list says what it is {bare or ""}')
    ok(pg.evaluate("!!document.querySelector('#amBack [data-cab=\"2048\"]') && !document.querySelector('#amList [data-cab=\"2048\"]')"), '2048 is under Back room')
    ok(not pg.locator('#amLast').count(), 'nothing is offered before a game has been played')
    pg.evaluate("localStorage.setItem('arcade.last', 'tidewall')"); games()
    ok(pg.locator('#amLast').is_visible() and 'TIDEWALL' in pg.inner_text('#amLast').upper(), 'the last game played is offered first')
    b.close()
sys.exit(1 if bad else 0)
