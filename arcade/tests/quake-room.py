# The Quake room (RJ 12-21): the arcade's third room. A marked door at the front right of the hall leads to it (the school's is at the front left),
# the Quake cabinet stands in it with QUAKE MODS (LibreQuake with a hook, or the player's own files) beside it, its link opens, and the door in the room leads back to the hall.
#   py -3 arcade/tests/quake-room.py [screenshot-folder]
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
for f in ('quake/index.html', 'arcade/quakeroom.js', 'arcade/decor/quake-torch.glb', 'arcade/decor/quake-crate.glb', 'arcade/decor/quake-shield.glb', 'arcade/decor/quake-sword.glb', 'thumbs/quake.jpg', 'games/quake/index.html', *[f'arcade/posters/{d}qr-{n}.webp' for d in ('', 'low/') for n in ('dungeon', 'hall', 'knight', 'runedoor', 'firepit', 'armour', 'shield')], *[f'arcade/decor/{d}quake-{n}.glb' for d in ('', 'low/') for n in ('wall-panel', 'floor', 'beam', 'arch', 'banner', 'wall-torch', 'crate', 'shield', 'sword')]):
    ok((ROOT / f).exists(), f'missing {f}')
ok("ARCADE_ROOM = 'quake'" in (ROOT / 'quake/index.html').read_text(encoding='utf-8'), 'the room page does not say which room it is')
lic = (ROOT / 'games/quake/MODS_LICENCE.md').read_text(encoding='utf-8') if (ROOT / 'games/quake/MODS_LICENCE.md').exists() else ''
ok(lic != '' and (ROOT / 'games/quakemods/LICENCES.md').exists(), 'the licence notes for the mods are there')
ok(not [f for f in (ROOT / 'games/quakemods').rglob('*') if f.suffix.lower() in ('.pak', '.pk3', '.bsp', '.dat', '.wad', '.zip')], 'the mods cabinet ships no game file and no mod')

srv = S(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_address[1]}/'

with sync_playwright() as p:
    br = p.chromium.launch(executable_path=CHROME, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])

    def page(w, h, touch):
        c = br.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch); pg = c.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200] + ' @ ' + pg.url))
        pg.on('console', lambda m: m.type == 'error' and ('/arcade/' in m.location.get('url', '') or '/quake/' in m.location.get('url', '')) and 'ERR_' not in m.text and errs.append(m.text[:300]))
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
            ok('quake' in ids and 'quakemods' not in ids, f'{tag}: the hall stands Quake (Retro Corner, phase 4), the mods cabinet only in the Quake room: {ids}')
            sch = pg.evaluate("import('../arcade/places.js').then(m=>m.DOOR.front)")
            pg.evaluate(f"__arcade.lobby.place({sch['x']},{sch['z']},Math.PI)"); pg.wait_for_function("__arcade.near==='school'", timeout=5000)
            door = pg.evaluate("import('../arcade/places.js').then(m=>m.QUAKE_DOOR.front)")
            pg.evaluate(f"__arcade.lobby.place({door['x']},{door['z']},Math.PI)"); pg.wait_for_function("__arcade.near==='quakeroom'", timeout=5000)
            ok('QUAKE ROOM' in pg.inner_text('#hubAct'), f'{tag}: the prompt at the door says QUAKE ROOM: {pg.inner_text("#hubAct")}')
            try: pg.wait_for_function("[...document.querySelectorAll('.hlabel')].some(e=>e.textContent.includes('QUAKE ROOM')&&e.offsetParent)", timeout=4000)
            except Exception: ok(False, f'{tag}: the door has no visible QUAKE ROOM sign')
            shot(pg, f'quake-door-{tag}')
            pg.wait_for_timeout(500); press('#hubAct'); pg.wait_for_url('**/quake/**', timeout=15000)
            room(pg, f'{tag}: the Quake room'); pg.wait_for_function('__arcade.hall.ready', timeout=30000)
            pg.wait_for_function("__arcade.near===null||true"); pg.wait_for_timeout(2500); shot(pg, f'quake-room-{tag}')
            ids = pg.evaluate("import('../arcade/places.js').then(m=>m.PLACED.map(s=>s.cab.id))")
            ok(ids == ['quake', 'quakemods', 'openarena'], f'{tag}: the Quake room stands {ids}')
            # the Quake cabinet: walk up, the prompt names it, its page opens
            q = pg.evaluate("import('../arcade/places.js').then(m=>m.PLACED[0].front)")
            pg.evaluate(f"__arcade.lobby.place({q['x']},{q['z']},Math.PI)"); pg.wait_for_function("__arcade.near==='quake'", timeout=5000)
            ok('QUAKE' in pg.inner_text('#hubAct'), f'{tag}: the prompt at the cabinet: {pg.inner_text("#hubAct")}')
            shot(pg, f'quake-cabinet-{tag}')
            pg.wait_for_timeout(500); press('#hubAct')
            pg.wait_for_selector('#arcGame iframe', state='attached', timeout=15000)
            link = pg.get_attribute('#arcGame iframe', 'src')
            ok('/games/quake/' in link, f'{tag}: the cabinet opens the wrong page: {link}')
            r = c.request.get(link); ok(r.status == 200, f'{tag}: the Quake page answers {r.status}')
            if touch and not pg.is_visible('#arcClose'): press('#arcTab')
            press('#arcClose'); pg.wait_for_selector('#arcGame iframe', state='detached', timeout=8000)
            room(pg, f'{tag}: CLOSE returns to the room', 'quake'); ok('/quake/' in pg.url, f'{tag}: CLOSE did not return to the room: {pg.url}')
            # the mods cabinet beside it: the prompt names it, its page opens and says what it needs
            m = pg.evaluate("import('../arcade/places.js').then(m=>m.PLACED[1].front)")
            pg.evaluate(f"__arcade.lobby.place({m['x']},{m['z']},Math.PI)"); pg.wait_for_function("__arcade.near==='quakemods'", timeout=5000)
            ok('QUAKE MODS' in pg.inner_text('#hubAct'), f'{tag}: the prompt at the mods cabinet: {pg.inner_text("#hubAct")}'); shot(pg, f'quake-mods-{tag}')
            pg.wait_for_timeout(500); press('#hubAct'); pg.wait_for_selector('#arcGame iframe', state='attached', timeout=15000)
            ok('/games/quakemods/' in pg.get_attribute('#arcGame iframe', 'src'), f'{tag}: the mods cabinet opens the wrong page')
            fr = pg.frame_locator('#arcGame iframe'); fr.locator('#pickBase').wait_for(timeout=15000); pg.wait_for_timeout(1500); ok('LibreQuake with the hook' in fr.locator('#why').inner_text(), f'{tag}: the mods page is not ready to play'); shot(pg, f'quake-mods-page-{tag}')
            if touch and not pg.is_visible('#arcClose'): press('#arcTab')
            press('#arcClose'); pg.wait_for_selector('#arcGame iframe', state='detached', timeout=8000); room(pg, f'{tag}: CLOSE returns from the mods page', 'quakemods')
            # OpenArena on the other side: the prompt, the page, and the match starts inside the arcade's frame
            m = pg.evaluate("import('../arcade/places.js').then(m=>m.PLACED[2].front)")
            pg.evaluate(f"__arcade.lobby.place({m['x']},{m['z']},Math.PI)"); pg.wait_for_function("__arcade.near==='openarena'", timeout=5000)
            ok('OPENARENA' in pg.inner_text('#hubAct'), f'{tag}: the prompt at OpenArena: {pg.inner_text("#hubAct")}'); shot(pg, f'openarena-{tag}')
            pg.wait_for_timeout(500); press('#hubAct'); pg.wait_for_selector('#arcGame iframe', state='attached', timeout=15000)
            ok('/games/openarena/' in pg.get_attribute('#arcGame iframe', 'src'), f'{tag}: OpenArena opens the wrong page')
            fr = pg.frame_locator('#arcGame iframe'); fr.locator('#start').wait_for(timeout=15000); (fr.locator('#start').tap if touch else fr.locator('#start').click)(); fr.locator('#top').wait_for(state='visible' if touch else 'attached', timeout=60000)
            pg.wait_for_function("document.querySelector('#arcGame iframe').contentWindow.__arena.state().playing", timeout=60000); pg.wait_for_timeout(2500); shot(pg, f'openarena-page-{tag}')
            if not touch: pg.keyboard.press('Escape'); pg.wait_for_function("document.querySelector('#arcGame iframe').contentWindow.__arena.state().paused", timeout=5000)   # the game holds the mouse until Esc
            if touch and not pg.is_visible('#arcClose'): press('#arcTab')
            press('#arcClose'); pg.wait_for_selector('#arcGame iframe', state='detached', timeout=8000); room(pg, f'{tag}: CLOSE returns from OpenArena', 'openarena')
            # the way back: the door
            back = pg.evaluate("import('../arcade/places.js').then(m=>m.DOOR.front)")
            pg.evaluate(f"__arcade.lobby.place({back['x']},{back['z']},Math.PI)"); pg.wait_for_function("__arcade.near==='arcade'", timeout=5000)
            press('#hubAct'); pg.wait_for_url('**/arcade/**', timeout=15000); room(pg, f'{tag}: the door leads back to the hall', 'quakeroom')
            ok('/arcade/' in pg.url, f'{tag}: not back in the hall: {pg.url}')
            # a cabinet link lands in the hall, at Quake's machine there (phase 4)
            pg.goto(BASE + 'arcade/?offline&at=quake'); room(pg, f'{tag}: ?at=quake lands at the machine', 'quake')
        except Exception as e:
            ok(False, f'{tag}: {type(e).__name__}: {str(e)[:300]}')
        ok(not errs, f'{tag}: page errors: {errs[:3]}')
        c.close()
    br.close()

print('quake-room: ' + ('FAIL ' + str(len(bad)) if bad else 'ok'))
sys.exit(1 if bad else 0)
