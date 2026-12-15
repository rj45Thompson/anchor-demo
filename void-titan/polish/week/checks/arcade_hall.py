# arcade-hall (RJ 12-14 "the main lobby should contain just arcade games and be a better arcade, models from Meshy"): the lobby is a hall
# of cabinets and arcade props. No town file is asked for, no shop or shop keeper is downloaded, every machine has its Meshy model, its own
# live screen and its name, an upright phone shows more than three machines, the phone downloads less than the town did, and it holds 60 fps.
#   py -3 void-titan/polish/week/checks/arcade_hall.py [screenshot-folder]
import functools, http.server, pathlib, socketserver, sys, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[4]
SHOTS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)
# what standing in the lobby downloaded with the night town (h-arcade 81f15c3, measured the same way), in bytes
TOWN = {'desk': 36.03e6, 'phone': 21.17e6, 'upright': 21.07e6}


class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass


class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, request, client_address):
        if not isinstance(sys.exc_info()[1], ConnectionError): super().handle_error(request, client_address)


bad = []
def ok(c, m):
    if not c: bad.append(m); print('FAIL ' + m, flush=True)


for f in ('town', 'town3d.js', 'hub3d.js', 'townmodels.js'):
    ok(not (ROOT / 'void-titan' / f).exists(), f'the town is still in the game: void-titan/{f}')

# how many machines have their whole screen inside the window
SEEN = """(()=>{const h=__sbfHub.hall;if(!h)return [];const cam=__sbf.view.showcase.camera;cam.updateMatrixWorld();
  return h.screens.filter(s=>{const p=s.pos.clone().project(cam);return p.z<1&&Math.abs(p.x)<0.95&&Math.abs(p.y)<0.95}).map(s=>s.id)})()"""
FRAMES = """new Promise(res=>{const t=[];let l=performance.now();function f(n){t.push(n-l);l=n;if(t.length<180)requestAnimationFrame(f);
  else{t.sort((a,b)=>a-b);res(t[90])}}requestAnimationFrame(f)})"""

srv = S(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_address[1]}/'

with sync_playwright() as p:
    br = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    for tag, w, h, touch in (('desk', 1280, 720, False), ('phone', 844, 390, True), ('upright', 390, 844, True)):
        c = br.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch); pg = c.new_page(); errs, got = [], {}
        pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
        pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:300]))
        def fin(r):
            u = r.url.split('?')[0]
            if u.startswith(BASE):
                f = ROOT / u[len(BASE):]
                if f.is_file(): got[u[len(BASE):]] = f.stat().st_size
        pg.on('requestfinished', fin)
        pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
        try:
            pg.goto(BASE + 'void-titan/?offline'); pg.wait_for_function('window.__sbf&&window.__sbfHub', timeout=60000); pg.wait_for_timeout(1000)
            (pg.locator('#bContinue:visible, #bEnter:visible').first.tap if touch else pg.locator('#bContinue:visible, #bEnter:visible').first.click)()
            pg.wait_for_function("__sbfHub.timing.ms!==null", timeout=30000)
            pg.wait_for_function("__sbfHub.hall&&__sbfHub.hall.ready", timeout=30000); pg.wait_for_timeout(5000)
            ids = pg.evaluate("import('../arcade/room.js').then(m=>m.CABINETS.map(c=>c.id))")
            hall = pg.evaluate("({screens:__sbfHub.hall.screens.map(s=>s.id),names:__sbfHub.hall.screens.map(s=>s.name),models:__sbfHub.hall.models,tris:__sbf.view.composer?0:0})")
            ok(sorted(hall['screens']) == sorted(ids), f'{tag}: every cabinet has its own live screen: {hall["screens"]}')
            ok(sorted(hall['models']) == sorted(ids), f'{tag}: every cabinet has its Meshy model: {hall["models"]}')
            ok(all(hall['names']), f'{tag}: every cabinet has its name board')
            town = [u for u in got if '/town/' in u or u.endswith(('town3d.js', 'hub3d.js'))]
            ok(not town, f'{tag}: the lobby still downloads the town: {town[:5]}')
            shops = [u for u in got if u.endswith('.glb') and '/shop/' in u]
            ok(not shops, f'{tag}: the lobby still downloads shops and shop keepers: {shops}')
            own = [u for u in got if '/arcadehall/' in u]
            ok(own and all(('/low/' in u) == touch for u in own), f'{tag}: {"light" if touch else "full"} hall models: {own}')
            total = sum(got.values())
            ok(total < TOWN[tag] - 1e6, f'{tag}: the lobby downloads {total / 1e6:.1f} MB, the town was {TOWN[tag] / 1e6:.1f} MB')
            seen = pg.evaluate(SEEN)
            ok(len(seen) >= (5 if tag == 'upright' else 8), f'{tag}: machines on screen at the door: {len(seen)} {seen}')
            ms = pg.evaluate(FRAMES)
            ok(ms < 17.5, f'{tag}: median frame {ms:.1f} ms')
            if SHOTS: pg.screenshot(path=str(SHOTS / f'{tag}_hall.png'))
            print(f'     {tag}: {total / 1e6:.2f} MB, {len(seen)} machines seen, {ms:.1f} ms', flush=True)
        except Exception as e:
            ok(False, f'{tag}: {str(e).splitlines()[0][:300]}')
        ok(not errs, f'{tag}: page errors {errs[:3]}')
        c.close()
    br.close()

print('ok   arcade hall: every check' if not bad else f'FAIL arcade hall ({len(bad)})')
sys.exit(1 if bad else 0)
