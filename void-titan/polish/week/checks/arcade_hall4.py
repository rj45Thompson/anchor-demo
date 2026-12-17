# The arcade hall's fourth review, one case each: py -3 polish/week/checks/arcade_hall4.py history|profile|intro
import http.server, socketserver, threading, functools, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]; case = sys.argv[1]
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_address[1]}/'
def hall(pg):
    pg.wait_for_function('window.__arcade && !document.querySelector("#load")', timeout=90000); pg.wait_for_timeout(2500)
    if pg.is_visible('#pfGo'): pg.click('#pfGo'); pg.wait_for_timeout(1500)
def back(pg): pg.evaluate('setTimeout(() => history.back())'); pg.wait_for_timeout(3500)
def history(pg):
    # in from another page, a game closed with CLOSE, a game closed with the phone's Back: then ONE Back leaves the arcade
    pg.goto(URL + 'arcade/icon-192.png'); pg.goto(URL + 'arcade/?offline'); hall(pg)
    for how in ('close', 'back'):
        pg.evaluate("""async () => { const P = await import('/arcade/places.js'), s = P.PLACED.find(s => s.cab.id === '2048'); __arcade.lobby.place(s.front.x, s.front.z, 3.14); }""")
        pg.wait_for_function('__arcade.near === "2048"', timeout=30000)
        pg.wait_for_timeout(700); pg.click('#hubAct'); pg.wait_for_url('**/play.html*', timeout=30000); pg.wait_for_timeout(4000)
        if how == 'close':
            f = pg.frame(url=lambda u: 'play.html' in u) or pg.main_frame
            f.evaluate('document.querySelector("#arcClose").click()'); pg.wait_for_timeout(3500)
        else: back(pg)
        if 'play.html' in pg.url: return f'setup: {how} did not leave the game ({pg.url})'
        hall(pg)
        near = pg.evaluate('__arcade.near')
        if near != '2048': return f'back from the game ({how}) the hero is not at its machine: {near}'
    back(pg)
    return '' if pg.url.endswith('icon-192.png') else 'after two games, one Back from the hall does not leave it: ' + pg.url
def profile(pg):
    pg.goto(URL + 'arcade/icon-192.png'); pg.goto(URL + 'arcade/?offline'); hall(pg)
    pg.click('#lMe'); pg.wait_for_timeout(1200)
    if not pg.evaluate('__arcade.profile.isOpen()'): return 'setup: card did not open'
    back(pg)
    if '/arcade/?' not in pg.url: return 'Back with the profile card open left the arcade: ' + pg.url
    return 'Back did not close the profile card' if pg.evaluate('__arcade.profile.isOpen()') else ''
def intro(pg):
    pg.goto(URL + 'school/?offline'); pg.wait_for_function('window.__arcade && !document.querySelector("#load")', timeout=90000); pg.wait_for_timeout(2500)
    return pg.evaluate("""async () => { const w = (ms) => new Promise(r => setTimeout(r, ms)), A = __arcade, P = await import('/arcade/places.js'), opened = [];
      A.game.open = (c) => opened.push(c.id);
      if (document.querySelector('#schoolIntro').hidden) return 'setup: no welcome card';
      const s = P.PLACED.find(s => !s.cab.door && !s.cab.broken && s.cab.id !== P.BOSS_ID); A.lobby.place(s.front.x, s.front.z, 3.14);
      for (let i = 0; i < 80 && !A.near; i++) await w(200);
      if (!A.near) return 'setup: not at a machine';
      let down = false; const g = () => ({axes: [0, 0], buttons: Array.from({length: 17}, (_, i) => ({pressed: i === 0 && down}))});
      Object.defineProperty(navigator, 'getGamepads', {value: () => [g()], configurable: true});
      await w(700); down = true; await w(1500);
      if (opened.length) return 'controller A under the welcome card started ' + opened;
      return document.querySelector('#schoolIntro').hidden ? '' : 'controller A does not close the welcome card' }""")
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    phone = case != 'intro'
    pg = b.new_page(viewport={'width': 844, 'height': 390}, has_touch=phone, is_mobile=phone) if phone else b.new_page(viewport={'width': 1280, 'height': 640})
    bad = globals()[case](pg); b.close()
print(('FAIL ' + bad) if bad else 'ok   ' + case); sys.exit(1 if bad else 0)
