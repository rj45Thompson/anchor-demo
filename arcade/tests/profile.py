# arcade-profile (RJ 12-15 "when you start the lobby, let's create your profile. Select your avatar"): MAKE YOUR PROFILE has every Meshy
# hero to pick from (a first visit is a guest and is NOT shown it, marketing 12-21: arcade/tests/guest.py; the top bar's chip opens it here); a pick changes the player's hero in the hall at once; ENTER saves name and avatar;
# the next visit goes straight in with that avatar; the top bar's chip opens the card again, and closing it without DONE keeps the old one.
# Checked at a desktop, an upright phone and a phone held sideways, offline (no server needed).
#   py -3 arcade/tests/profile.py [screenshot-folder]
import functools, http.server, pathlib, socketserver, sys, threading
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
SAVED = "(()=>{const s=JSON.parse(localStorage.getItem('brp-save')||'null');return s&&[s.name,s.picks.avatar]})()"

with sync_playwright() as p:
    br = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    for tag, opts in (('desk', dict(viewport={'width': 1280, 'height': 720})), ('upright', dict(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)),
                      ('sideways', dict(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True))):
        c = br.new_context(**opts); pg = c.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
        try:
            pg.goto(BASE + 'arcade/?offline'); pg.wait_for_function('window.__arcade&&__arcade.timing.ms!==null', timeout=60000)
            ok(not pg.evaluate(OPEN), f'{tag}: a first visit does not open the profile card (a guest walks in)')
            pg.click('#lMe'); pg.wait_for_function(OPEN, timeout=5000)
            n = pg.evaluate("document.querySelectorAll('#pfGrid .pftile').length")
            heads = pg.evaluate("[...document.querySelectorAll('.pfhead')].length"); ok(n == pg.evaluate("import('../arcade/profile.js').then(m=>m.AVATARS.length)") and n >= 32 and heads >= 2, f'{tag}: every Meshy hero and every character of the lobby is an avatar ({n}, {heads} rows)')
            ok(pg.evaluate("[...document.querySelectorAll('#pfGrid img')].every(i=>i.getAttribute('src').includes('/avatars/'))"), f'{tag}: every tile has its portrait')
            # every tile is whole (a short grid once squashed its rows) and inside the card's scroller
            ok(pg.evaluate("[...document.querySelectorAll('.pftile')].every(t=>{const r=t.getBoundingClientRect();return r.height>=r.width*1.2})"), f'{tag}: the tiles keep their 4:5 shape')
            want = pg.evaluate("(()=>{const t=[...document.querySelectorAll('.pftile')].find(t=>t.getAttribute('aria-selected')!=='true');return +t.dataset.ch})()")
            pg.locator(f'.pftile[data-ch="{want}"]').scroll_into_view_if_needed(); pg.locator(f'.pftile[data-ch="{want}"]').click()
            pg.wait_for_function(f"__arcade.lobby.me.heroCh==={want}&&__arcade.lobby.me.hero", timeout=20000)
            ok(True, f'{tag}: a pick dresses the hero in the hall at once')
            if SHOTS: pg.wait_for_timeout(1200); pg.screenshot(path=str(SHOTS / f'profile_{tag}.png'))
            pg.fill('#lName', 'Tester ' + tag[:4]); pg.click('#pfGo')
            pg.wait_for_function(f"!({OPEN})", timeout=5000)
            ok(pg.evaluate(SAVED) == ['Tester ' + tag[:4], want], f'{tag}: ENTER saves the name and avatar: {pg.evaluate(SAVED)}')
            ok(pg.inner_text('#lMeName') == 'Tester ' + tag[:4], f'{tag}: the top bar shows the name')
            pg.reload(); pg.wait_for_function('window.__arcade&&__arcade.timing.ms!==null', timeout=60000)
            ok(not pg.evaluate(OPEN), f'{tag}: the next visit goes straight in')
            ok(pg.evaluate('__arcade.lobby.me.heroCh') == want, f'{tag}: ... as the saved avatar')
            # the chip opens it again; a different pick then Esc / close keeps the saved one
            pg.click('#lMe'); pg.wait_for_function(OPEN, timeout=5000)
            other = pg.evaluate(f"+[...document.querySelectorAll('.pftile')].find(t=>+t.dataset.ch!=={want}).dataset.ch")
            pg.locator(f'.pftile[data-ch="{other}"]').scroll_into_view_if_needed(); pg.locator(f'.pftile[data-ch="{other}"]').click(); pg.click('#pfClose')
            pg.wait_for_function(f"!({OPEN})&&__arcade.lobby.me.heroCh==={want}", timeout=5000)
            ok(pg.evaluate(SAVED)[1] == want, f'{tag}: closing without DONE keeps the saved avatar')
            ok(not errs, f'{tag}: no page errors {errs[:2]}')
        except Exception as e:
            ok(False, f'{tag}: {str(e).splitlines()[0][:200]}')
        c.close()
    br.close()
print('FAIL ' + str(len(bad)) if bad else 'ok   profile: every check'); sys.exit(1 if bad else 0)
