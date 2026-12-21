# arcade-guest (marketing 12-21: a "Create your profile" wall at phone size lost first-time players): a first visit with EMPTY storage
# shows no profile form at all, the player is walking within 3 s as a guest with a cute random name, the profile board in the hall opens
# MAKE YOUR PROFILE, and after saving the name changes. Desktop, upright phone, phone held sideways, offline (no server needed).
#   py -3 arcade/tests/guest.py [screenshot-folder]
import functools, http.server, pathlib, socketserver, sys, threading, time
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
SHOTS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)


class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass


class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, request, client_address):
        if not isinstance(sys.exc_info()[1], ConnectionError): super().handle_error(request, client_address)


bad = []
def ok(c, m):
    print(('ok   ' if c else 'FAIL ') + m, flush=True)
    if not c: bad.append(m)


srv = S(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_address[1]}/'
OPEN = "!document.querySelector('#profile').hidden"
# any element a player can SEE that says create/make your profile (the board's own text is drawn in the 3D scene, not the page)
FORM_SHOWN = "[...document.querySelectorAll('#profile, #profile *')].some(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'})"
POS = "(()=>{const m=__arcade.lobby.me;return m?[m.x,m.z]:null})()"

with sync_playwright() as p:
    br = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    for tag, opts, touch in (('pc', dict(viewport={'width': 1280, 'height': 720}), False),
                             ('phone', dict(viewport={'width': 412, 'height': 915}, has_touch=True, is_mobile=True), True),
                             ('phone-landscape', dict(viewport={'width': 915, 'height': 412}, has_touch=True, is_mobile=True), True)):
        c = br.new_context(**opts); pg = c.new_page(); errs = []   # a fresh context: empty localStorage, nothing set up
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        try:
            pg.goto(BASE + 'arcade/?offline'); pg.wait_for_function('window.__arcade&&__arcade.timing.ms!==null', timeout=60000)
            t0 = time.time()
            ok(pg.evaluate("localStorage.getItem('brp-save')") is None or pg.evaluate("!JSON.parse(localStorage.getItem('brp-save')).picks.avatar"), f'{tag}: storage had no profile')
            ok(not pg.evaluate(OPEN) and not pg.evaluate(FORM_SHOWN), f'{tag}: no profile form on a first visit')
            name = pg.inner_text('#lMeName')
            ok(bool(name.strip()) and name.strip() != 'Player', f'{tag}: a guest name is shown: {name!r}')
            ok(pg.evaluate('__arcade.lobby.me.name') == name, f'{tag}: the walker carries the same name')
            a, b = pg.evaluate(POS), None
            pg.evaluate("__arcade.lobby.walkTo(0, 4.4)")
            while time.time() - t0 < 3 and not (b and abs(b[1] - a[1]) > 0.3): pg.wait_for_timeout(150); b = pg.evaluate(POS)
            ok(b and abs(b[1] - a[1]) > 0.3, f'{tag}: the player is walking within 3 s ({a} -> {b})')
            if SHOTS: pg.wait_for_timeout(1500); pg.screenshot(path=str(SHOTS / f'guest-entry-{tag}.png'))
            # the board: walk to it, the prompt says so, E / the tap opens MAKE YOUR PROFILE
            front = pg.evaluate("import('/arcade/places.js').then(m=>[m.BOARD.front.x,m.BOARD.front.z])")
            pg.evaluate(f"__arcade.lobby.walkTo({front[0]}, {front[1]})")
            pg.wait_for_function("__arcade.near==='profileboard'", timeout=20000)
            pg.wait_for_timeout(700)
            if touch: pg.click('#hubAct')
            else: pg.keyboard.press('e')
            pg.wait_for_function(OPEN, timeout=5000)
            ok(pg.inner_text('#pfTitle') == 'MAKE YOUR PROFILE' and pg.is_visible('#pfClose'), f'{tag}: the board opens MAKE YOUR PROFILE, which can be closed')
            if SHOTS: pg.wait_for_timeout(1200); pg.screenshot(path=str(SHOTS / f'guest-board-{tag}.png'))
            pg.click('#pfClose'); pg.wait_for_function(f"!({OPEN})", timeout=5000)
            ok(pg.inner_text('#lMeName') == name, f'{tag}: closing the card keeps the guest as it was')
            pg.wait_for_timeout(400)
            if touch: pg.click('#hubAct')
            else: pg.keyboard.press('e')
            pg.wait_for_function(OPEN, timeout=5000)
            pg.fill('#lName', 'Tester ' + tag[:5]); pg.click('#pfGo'); pg.wait_for_function(f"!({OPEN})", timeout=5000)
            ok(pg.inner_text('#lMeName') == 'Tester ' + tag[:5] and pg.evaluate('__arcade.lobby.me.name') == 'Tester ' + tag[:5], f'{tag}: after creating, the name changes: {pg.inner_text("#lMeName")!r}')
            pg.reload(); pg.wait_for_function('window.__arcade&&__arcade.timing.ms!==null', timeout=60000)
            ok(pg.inner_text('#lMeName') == 'Tester ' + tag[:5] and not pg.evaluate(OPEN), f'{tag}: the next visit keeps the profile')
            ok(not errs, f'{tag}: no page errors {errs[:2]}')
        except Exception as e:
            ok(False, f'{tag}: {str(e).splitlines()[0][:200]}')
        c.close()
    br.close()
print('FAIL ' + str(len(bad)) if bad else 'ok   guest: every check'); sys.exit(1 if bad else 0)
