# The QUAKE MODS page in a real browser: the free game with a slow line, then pick files, play the stand-in base game, the tiny mod on it, our hook, remember, forget, refuse.
#   py games/quakemods/tests/play.py <work-folder>     (test files come from tests/fixture.mjs: none of id's data)
import functools, http.server, json, pathlib, socketserver, subprocess, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[3]; W = pathlib.Path(sys.argv[1]); W.mkdir(parents=True, exist_ok=True)
subprocess.run(['node', str(pathlib.Path(__file__).with_name('fixture.mjs')), str(W / 'fix')], check=True)
F = lambda *n: [str(W / 'fix' / x) for x in n]
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, *a): pass
srv = S(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_address[1]}/'
bad = []; log = {}
def ok(c, m):
    print(('ok   ' if c else 'FAIL ') + m, flush=True)
    if not c: bad.append(m)
with sync_playwright() as p:
    br = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu'])
    def page(w, h, touch):
        c = br.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, device_scale_factor=2 if touch else 1); pg = c.new_page(); errs = []; posts = []; log[pg] = []; pg.on('console', lambda m: log[pg].append(m.text[:200]))
        pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:300]))
        pg.on('request', lambda r: posts.append(r.url) if r.method != 'GET' or not r.url.startswith((BASE, 'data:', 'blob:')) else None)
        pg.goto(BASE + 'games/quakemods/'); pg.wait_for_function('window.__quakemods', timeout=30000); return c, pg, errs, posts
    say = lambda pg, t: pg.inner_text(f'{t} .say')
    # where the server has the player: the stand-in program gives him no body, so the client's own entity stays where it was
    st = lambda pg: pg.evaluate('({...window.__quake.state(), origin: [...SV.svs.clients[0].edict.v_float.slice(PR.entvars.origin, PR.entvars.origin + 3)]})')
    def play(pg, touch):
        (pg.tap if touch else pg.click)('#start')
        try: pg.wait_for_function('window.__quake.state().connected', timeout=15000)
        except Exception: print('FAIL it did not start:', pg.inner_text('#status'), log[pg][-12:]); raise
        pg.wait_for_timeout(1500)
    def free(c, pg, tag, touch):   # LibreQuake on a slow line (20 Mbit): a bar, the level, every key of the page works, a way out that is too early waits, a mod on top
        net = c.new_cdp_session(pg); net.send('Network.enable'); net.send('Network.emulateNetworkConditions', {'offline': False, 'latency': 40, 'downloadThroughput': 2.5e6, 'uploadThroughput': 1e6})
        (pg.tap if touch else pg.click)('#start'); seen = set()
        for i in range(60):
            seen.add(pg.inner_text('#status') if pg.is_visible('#status') else ''); i == 22 and pg.screenshot(path=str(W / f'load-{tag}.png')); pg.wait_for_timeout(100)
            if pg.evaluate('!!window.__quake?.state().connected'): break
        bar = [x for x in seen if x.startswith('LIBREQUAKE ') and x.endswith('%')]; ok(len(bar) > 5, f'{tag}: free: the bar moves: {len(bar)} steps')
        pg.wait_for_function('CL.cls.signon===4', timeout=20000); pg.wait_for_timeout(600); s = st(pg); ok(s['level'] == 'Baseless Base Banter' and s['health'] == 100, f"{tag}: free: {s['level']}")
        n = s['shells']; b = pg.locator('#pad [data-name=FIRE]').bounding_box() if touch else None
        if touch: pg.touchscreen.tap(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2)
        else: pg.keyboard.down('Control'); pg.wait_for_timeout(150); pg.keyboard.up('Control')
        pg.wait_for_timeout(500); ok(st(pg)['shells'] < n, f'{tag}: free: FIRE fires: {n} -> {st(pg)["shells"]}')
        early = pg.evaluate("COM.searchpaths[0].pack.length"); pg.evaluate("Cmd.text+='changelevel lq_e0m8\\n'"); pg.wait_for_timeout(120); wait = pg.is_visible('#status') and pg.inner_text('#status'); pg.wait_for_function("CL.state.levelname==\"Satan's Smelly Spawn\"&&CL.cls.signon===4", timeout=30000); pg.wait_for_timeout(300)
        ok((wait == 'LOADING THE LEVEL' or early == 10) and not pg.is_visible('#status'), f'{tag}: free: a level that is not here yet is waited for ({early - 1} of 9 were here): {wait}')
        pg.evaluate("Cmd.text+='map lq_e0m2\\n'"); pg.wait_for_function("CL.state.levelname=='Cruel Cave Conundrum'&&CL.cls.signon===4", timeout=20000); pg.evaluate("Cmd.text+='changelevel e0-level-trans\\n'"); pg.wait_for_function("CL.state.levelname=='Mountainous Mining Menace'", timeout=20000); ok(True, f'{tag}: free: the unbuilt way out goes on to the next level')
        net.send('Network.emulateNetworkConditions', {'offline': False, 'latency': 0, 'downloadThroughput': -1, 'uploadThroughput': -1})
        pg.reload(); pg.wait_for_function('window.__quakemods', timeout=30000); pg.set_input_files('#inMod', F('tinymod.zip')); pg.wait_for_function("document.querySelector('#tMod').dataset.how==='ok'"); play(pg, touch); s = st(pg); pg.screenshot(path=str(W / f'freemod-{tag}.png')); ok(s['health'] == 77 and s['level'] == 'The tiny mod', f"{tag}: free: a mod runs on it: {s['level']}, health {s['health']}")
    for tag, w, h, touch in (('pc', 1280, 720, False), ('phone', 844, 390, True), ('upright', 390, 844, True)):
        c, pg, errs, posts = page(w, h, touch); pg.wait_for_timeout(600); pg.screenshot(path=str(W / f'pick-{tag}.png'))
        pg.wait_for_function("!document.querySelector('#start').disabled"); ok('LibreQuake' in pg.inner_text('#why') and pg.locator('#map option').count() == 9, f'{tag}: PLAY is ready at once: {pg.inner_text("#why")}')
        ok(pg.evaluate('document.documentElement.scrollWidth<=innerWidth&&document.querySelector("#intro").scrollWidth<=innerWidth'), f'{tag}: nothing sticks out sideways')
        small = pg.evaluate("[...document.querySelectorAll('#intro button')].filter(b=>b.offsetParent&&(b.getBoundingClientRect().height<43||b.scrollWidth>b.clientWidth+1)).map(b=>b.textContent)")
        ok(not small, f'{tag}: buttons are thumb size and hold their words {small}')
        pg.set_input_files('#inBase', F('PAK0.PAK')); pg.wait_for_function("document.querySelector('#tBase').dataset.how==='bad'"); ok('shareware' in say(pg, '#tBase') and 'LibreQuake' in pg.inner_text('#why'), f'{tag}: pak0 alone is refused: {say(pg, "#tBase")}')
        pg.set_input_files('#inBase', F('PAK0.PAK', 'PAK1.PAK')); pg.wait_for_function("document.querySelector('#tBase').dataset.how==='ok'"); ok(pg.inner_text('#why') == 'Quake with the hook. Ready.', f'{tag}: both paks: ready')
        pg.set_input_files('#inMod', F('qwmod.zip')); pg.wait_for_function("document.querySelector('#tMod').dataset.how==='bad'"); ok('QuakeWorld' in say(pg, '#tMod') and pg.is_enabled('#start'), f'{tag}: a QuakeWorld mod is refused, the base game still plays')
        if tag == 'pc': pg.screenshot(path=str(W / 'pick-bad.png'))
        play(pg, touch); s = st(pg)
        ok(s['health'] == 100 and s['level'] == 'The test room' and str(s['registered']) == '1', f"{tag}: base game runs: {s['level']}, health {s['health']}")
        # the hook: look at the far wall, 1500 away is out of reach: nothing; from nearer it pulls
        pg.evaluate("Cmd.text+='+hook\\n'"); pg.wait_for_timeout(1200); s2 = st(pg); hk = pg.evaluate("({...__quakemods.hook})"); ok(hk['throws'] == 1 and hk['hits'] == 0 and abs(s2['origin'][0] - s['origin'][0]) < 5, f'{tag}: a wall out of reach: the hook falls short')
        pg.evaluate("Cmd.text+='-hook\\n';SV.svs.clients[0].edict.v_float[PR.entvars.origin]=-300;V.StopPitchDrift();CL.state.viewangles[0]=-14;CL.state.viewangles[1]=0"); pg.wait_for_timeout(400)
        if touch: b = pg.locator('#pad [data-name=HOOK]').bounding_box(); cd = c.new_cdp_session(pg); cd.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': b['x'] + b['width'] / 2, 'y': b['y'] + b['height'] / 2}]})
        else: pg.keyboard.down('f')
        track = []
        for i in range(20): pg.wait_for_timeout(110); track.append([round(x) for x in st(pg)['origin']]); i == 1 and pg.screenshot(path=str(W / f'hook-{tag}.png'))
        top = track[-1]; ok(top[0] > 650 and top[2] > 180, f'{tag}: the hook carries you across and up: {track[0]} -> {top}')
        pg.wait_for_timeout(700); hang = st(pg)['origin']; ok(abs(hang[2] - top[2]) < 20, f'{tag}: you hang there while you hold it: {hang[2]:.0f}')
        if touch: cd.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        else: pg.keyboard.up('f')
        pg.wait_for_timeout(1500); ok(st(pg)['origin'][2] < 40, f'{tag}: let go and you drop: {st(pg)["origin"][2]:.0f}')
        # come back: the base game is remembered; now with the mod
        pg.reload(); pg.wait_for_function('window.__quakemods', timeout=30000); ok(pg.inner_text('#tBase h2') == 'YOUR QUAKE', f'{tag}: the files are remembered')
        pg.set_input_files('#inMod', F('tinymod.zip')); pg.wait_for_function("document.querySelector('#tMod').dataset.how==='ok'"); pg.wait_for_timeout(200); pg.screenshot(path=str(W / f'ready-{tag}.png'))
        play(pg, touch); s = st(pg); pg.screenshot(path=str(W / f'mod-{tag}.png'))
        ok(s['health'] == 77 and s['level'] == 'The tiny mod', f"{tag}: the mod's own program and level run: {s['level']}, health {s['health']}")
        pg.reload(); pg.wait_for_function('window.__quakemods', timeout=30000); (pg.tap if touch else pg.click)('#hookOn'); (pg.tap if touch else pg.click)('#dropMod'); play(pg, touch); ok(st(pg)['health'] == 100 and pg.evaluate('__quakemods.hook===null') and not pg.is_visible('#pad [data-name=HOOK]'), f'{tag}: without the mod and the hook it is plain Quake again')
        pg.reload(); pg.wait_for_function('window.__quakemods', timeout=30000); (pg.tap if touch else pg.click)('#forget'); pg.wait_for_timeout(300); pg.reload(); pg.wait_for_function('window.__quakemods', timeout=30000); ok(pg.inner_text('#tBase h2') == 'LIBREQUAKE' and not pg.is_visible('#forget'), f'{tag}: FORGET MY FILES forgets them, the free game is back')
        free(c, pg, tag, touch)
        ok(not posts, f'{tag}: nothing left the device {posts[:2]}'); ok(not errs, f'{tag}: no page errors {errs[:3]}'); c.close()
    br.close()
print('quakemods play: ' + ('FAIL ' + str(len(bad)) if bad else 'ok')); sys.exit(1 if bad else 0)
