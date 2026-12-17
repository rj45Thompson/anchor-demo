# The arcade hall's fifth review, one case each: py -3 polish/week/checks/arcade_hall5.py thumb|swap|invite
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
STAND = """async () => { const P = await import('/arcade/places.js'), s = P.PLACED.find(s => s.cab.id === '2048'); __arcade.lobby.place(s.front.x, s.front.z, 3.14); }"""
def mid(pg, sel):
    r = pg.locator(sel).bounding_box(); return {'x': r['x'] + r['width'] / 2, 'y': r['y'] + r['height'] / 2}
def thumb(pg):
    # the left thumb holds the walking stick, the right thumb taps MENU: a second finger gets no click from the browser
    pg.goto(URL + 'arcade/?offline'); hall(pg)
    c = pg.context.new_cdp_session(pg); s = {**mid(pg, '#lStick'), 'id': 1}; m = {**mid(pg, '#hubMenu'), 'id': 2}
    t = lambda k, pts: c.send('Input.dispatchTouchEvent', {'type': k, 'touchPoints': pts})
    t('touchStart', [s]); pg.wait_for_timeout(400); t('touchStart', [s, m]); pg.wait_for_timeout(120); t('touchEnd', [m]); pg.wait_for_timeout(900)
    if not pg.is_visible('#arcMenu'): return 'with a thumb on the stick, a tap on MENU does nothing'
    t('touchEnd', []); pg.wait_for_timeout(500)
    pg.tap('#amResume'); pg.wait_for_timeout(700)
    pg.tap('#hubMenu'); pg.wait_for_timeout(900)
    return '' if pg.is_visible('#arcMenu') else 'a one-finger tap on MENU no longer opens it'
def swap(pg):
    # the big button says WAVE; a machine comes into reach under the thumb and it turns into PLAY in the same instant
    pg.goto(URL + 'arcade/?offline'); hall(pg)
    r = pg.evaluate("""async () => { const P = await import('/arcade/places.js'), s = P.PLACED.find(s => s.cab.id === '2048'), b = document.querySelector('#hubAct');
      if (b.textContent !== 'WAVE') return 'setup: ' + b.textContent;
      const done = new Promise(res => new MutationObserver((_, o) => { if (b.dataset.st !== 'cabinet') return; o.disconnect(); setTimeout(() => { b.click(); res(''); }, 120); }).observe(b, {attributes: true}));
      __arcade.lobby.place(s.front.x, s.front.z, 3.14); return await done; }""")
    if r: return r
    pg.wait_for_timeout(2500)
    if 'play.html' in pg.url: return 'a tap on WAVE as a machine came into reach started the game'
    pg.tap('#hubAct')
    try: pg.wait_for_url('**/play.html*', timeout=15000)
    except Exception: return 'PLAY no longer starts the game'
    return ''
def invite(pg):
    pg.goto(URL + 'arcade/?offline'); hall(pg)
    pg.click('#lMe'); pg.wait_for_timeout(1500)
    if not pg.evaluate('__arcade.profile.isOpen()'): return 'setup: card did not open'
    pg.evaluate("__arcade.lobby.onMsg({t: 'invite', from: 7, name: 'Sam'})"); pg.wait_for_timeout(1500)
    ok = pg.evaluate("""() => { const b = document.querySelector('#lAccept'), r = b.getBoundingClientRect(), e = r.width && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && b.contains(e) && getComputedStyle(b).visibility !== 'hidden' }""")
    return '' if ok else 'an invite that arrives with the profile card open cannot be seen or answered (it lapses in 20 s)'
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True)
    bad = globals()[case](pg); b.close()
print(('FAIL ' + bad) if bad else 'ok   ' + case); sys.exit(1 if bad else 0)
