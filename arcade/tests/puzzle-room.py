# The Puzzle room (RJ 12-21): a third door in the hall (front middle) leads to it, the Pop Stack and Gem Brawl cabinets stand in it, each link opens (200), the door leads back.
#   py -3 arcade/tests/puzzle-room.py [screenshot-folder]
import functools, http.server, pathlib, socketserver, sys, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
SHOTS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1] != '-' else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)
PROFILE_OK = "(()=>{const p=document.querySelector('#profile');if(p&&!p.hidden)document.querySelector('#pfGo').click();return true})()"
CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'

class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass

class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, request, client_address):
        if isinstance(sys.exc_info()[1], (ConnectionError,)): return
        super().handle_error(request, client_address)

bad = []
def ok(c, m):
    if not c: bad.append(m); print('FAIL ' + m, flush=True)

# ---------- the files ----------
for f in ('puzzle/index.html', 'puzzle/room.css', 'arcade/puzzleroom.js', 'thumbs/popstack.jpg', 'thumbs/gembrawl.jpg', 'thumbs/wordwheel.jpg', 'puzzle/words/index.html', 'puzzle/panel/index.html', 'puzzle/fight/index.html', 'puzzle/shared/models/gem-red.glb', 'puzzle/shared/models/fighter-bunny.glb'):
    ok((ROOT / f).exists(), f'missing {f}')
ok("ARCADE_ROOM = 'puzzle'" in (ROOT / 'puzzle/index.html').read_text(encoding='utf-8'), 'the room page does not say which room it is')
ok('hockey' not in (ROOT / 'arcade/puzzleroom.js').read_text(encoding='utf-8').lower().split('export const puzzle_ids')[1].split('\n')[0], 'air hockey is not in the Puzzle room')

srv = S(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_address[1]}/'

with sync_playwright() as p:
    br = p.chromium.launch(executable_path=CHROME, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])

    def page(w, h, touch):
        c = br.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch); pg = c.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200] + ' @ ' + pg.url))
        pg.on('console', lambda m: m.type == 'error' and ('/arcade/' in m.location.get('url', '') or '/puzzle/' in m.location.get('url', '')) and 'ERR_' not in m.text and errs.append(m.text[:300]))
        pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
        return c, pg, errs

    def shot(pg, name):
        if SHOTS: pg.wait_for_timeout(1200); pg.screenshot(path=str(SHOTS / (name + '.png')))

    def room(pg, what, near=None, t=60000):
        try: pg.wait_for_function('window.__arcade&&__arcade.timing.ms!==null' + (f"&&__arcade.near==='{near}'" if near else ''), timeout=t); pg.evaluate(PROFILE_OK); return True
        except Exception: ok(False, f'{what}: not in the room{" at " + near if near else ""}: {pg.url}'); return False

    for tag, w, h, touch in (('pc', 1280, 720, False), ('upright', 412, 915, True), ('phone', 915, 412, True)):
        c, pg, errs = page(w, h, touch)
        press = (lambda sel: pg.locator(sel).first.tap(timeout=8000)) if touch else (lambda sel: pg.locator(sel).first.click(timeout=8000))
        try:
            pg.goto(BASE + 'arcade/?offline'); room(pg, f'{tag}: the hall'); pg.wait_for_function('__arcade.hall.ready', timeout=30000)
            ids = pg.evaluate("import('../arcade/places.js').then(m=>m.PLACED.map(s=>s.cab.id))")
            ok('popstack' not in ids and 'gembrawl' not in ids and 'wordwheel' not in ids and 'doom' in ids, f'{tag}: the hall no longer stands the puzzle cabinets: {ids}')
            P = pg.evaluate("import('../arcade/places.js').then(m=>({s:m.DOOR.front,q:m.QUAKE_DOOR.front,p:m.PUZZLE_DOOR.front}))")
            for k, nm in (('s', 'school'), ('q', 'quakeroom')):
                pg.evaluate(f"__arcade.lobby.place({P[k]['x']},{P[k]['z']},Math.PI)"); pg.wait_for_function(f"__arcade.near==='{nm}'", timeout=5000)
            pg.evaluate(f"__arcade.lobby.place({P['p']['x']},{P['p']['z']},Math.PI)"); pg.wait_for_function("__arcade.near==='puzzleroom'", timeout=5000)
            ok('PUZZLE ROOM' in pg.inner_text('#hubAct'), f'{tag}: the prompt at the door says PUZZLE ROOM: {pg.inner_text("#hubAct")}')
            try: pg.wait_for_function("[...document.querySelectorAll('.hlabel')].some(e=>e.textContent.includes('PUZZLE ROOM')&&e.offsetParent)", timeout=4000)
            except Exception: ok(False, f'{tag}: the door has no visible PUZZLE ROOM sign')
            shot(pg, f'puzzle-door-{tag}')
            pg.wait_for_timeout(500); press('#hubAct'); pg.wait_for_url('**/puzzle/**', timeout=15000)
            room(pg, f'{tag}: the Puzzle room'); pg.wait_for_function('__arcade.hall.ready', timeout=30000)
            pg.wait_for_timeout(2500); shot(pg, f'puzzle-room-{tag}')
            ids = pg.evaluate("import('../arcade/places.js').then(m=>m.PLACED.map(s=>s.cab.id))")
            ok(ids == ['popstack', 'gembrawl', 'wordwheel'], f'{tag}: the Puzzle room stands {ids}')
            for i, (cid, path) in enumerate((('popstack', '/puzzle/panel/'), ('gembrawl', '/puzzle/fight/'), ('wordwheel', '/puzzle/words/'))):
                q = pg.evaluate(f"import('../arcade/places.js').then(m=>m.PLACED[{i}].front)")
                pg.evaluate(f"__arcade.lobby.place({q['x']},{q['z']},Math.PI)"); pg.wait_for_function(f"__arcade.near==='{cid}'", timeout=5000)
                shot(pg, f'puzzle-cabinet-{cid}-{tag}')
                pg.wait_for_timeout(500); press('#hubAct')
                pg.wait_for_selector('#arcGame iframe', state='attached', timeout=15000)
                link = pg.get_attribute('#arcGame iframe', 'src')
                ok(path in link, f'{tag}: {cid} opens the wrong page: {link}')
                r = c.request.get(link); ok(r.status == 200, f'{tag}: {cid} page answers {r.status}')
                if touch and not pg.is_visible('#arcClose'): press('#arcTab')
                press('#arcClose'); pg.wait_for_selector('#arcGame iframe', state='detached', timeout=8000)
                room(pg, f'{tag}: CLOSE returns to the room', cid); ok('/puzzle/' in pg.url, f'{tag}: CLOSE did not return to the room: {pg.url}')
            back = pg.evaluate("import('../arcade/places.js').then(m=>m.DOOR.front)")
            pg.evaluate(f"__arcade.lobby.place({back['x']},{back['z']},Math.PI)"); pg.wait_for_function("__arcade.near==='arcade'", timeout=5000)
            press('#hubAct'); pg.wait_for_url('**/arcade/**', timeout=15000); room(pg, f'{tag}: the door leads back to the hall', 'puzzleroom')
            ok('/arcade/' in pg.url, f'{tag}: not back in the hall: {pg.url}')
            pg.goto(BASE + 'arcade/?offline&at=popstack'); pg.wait_for_url('**/puzzle/**', timeout=15000); room(pg, f'{tag}: ?at=popstack lands in the room', 'popstack')
        except Exception as e:
            ok(False, f'{tag}: {type(e).__name__}: {str(e)[:300]}')
        ok(not errs, f'{tag}: page errors: {errs[:3]}')
        c.close()
    br.close()

print('puzzle-room: ' + ('FAIL ' + str(len(bad)) if bad else 'ok'))
sys.exit(1 if bad else 0)
