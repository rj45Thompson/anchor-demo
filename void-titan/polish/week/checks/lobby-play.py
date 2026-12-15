# walk up to a cabinet in the town, press E (or tap), the game opens over the town; CLOSE and the phone's Back both close it
import http.server, socketserver, threading, functools, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
bad = []
def ok(c, m):
    if not c: bad.append(m); print('FAIL ' + m)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    for tag, w, h, touch in (('desk', 1280, 640, False), ('phone', 844, 390, True)):
        c = b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch); pg = c.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
        pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/void-titan/?offline'); pg.wait_for_function('window.__sbfHub', timeout=60000); pg.wait_for_timeout(1500)
        pg.touchscreen.tap(w // 2, int(h * .85)) if touch else pg.keyboard.press('KeyE')
        pg.wait_for_function('__sbfHub.timing.ms!==null', timeout=20000); pg.wait_for_timeout(800)
        cabs = pg.evaluate("import('./hubcabs.js').then(m=>m.streetCabinets().filter(s=>s.cab.id!==m.BOSS_ID).map(s=>({id:s.cab.id,pre:!!s.cab.preAlpha,...s.front})))")   # Boss Ripper opens its menu: one_lobby.py
        for k, s in enumerate(cabs):
            pg.evaluate(f"__sbf.lobby.place({s['x']},{s['z']},Math.PI)"); pg.wait_for_timeout(350)
            act = pg.locator('#hubAct')
            ok(act.is_visible() and 'PLAY' in act.inner_text(), f"{tag} {s['id']}: a PLAY prompt in front of the cabinet")
            if not act.is_visible(): continue
            act.tap() if touch else pg.keyboard.press('KeyE'); pg.wait_for_timeout(600)
            st = pg.evaluate("({game:!!document.querySelector('#arcGame iframe')&&!document.querySelector('#arcGame').hidden,stage:!!document.querySelector('#arcStage')&&!document.querySelector('#arcStage').hidden,src:(document.querySelector('#arcGame iframe')||{}).src||''})")
            ok(st['game'], f"{tag} {s['id']}: the game opens over the town")
            ok(st['stage'] == s['pre'], f"{tag} {s['id']}: pre-alpha notice {'shown' if s['pre'] else 'absent'}")
            if not st['game']: continue
            if k % 2: pg.go_back()
            else: pg.locator('#arcClose').tap() if touch else pg.locator('#arcClose').click()
            pg.wait_for_timeout(500)
            st = pg.evaluate("({game:!!document.querySelector('#arcGame iframe'),lobby:!document.querySelector('#lobby').hidden,title:!document.querySelector('#title').hidden})")
            ok(not st['game'] and st['lobby'] and not st['title'], f"{tag} {s['id']}: {'Back' if k % 2 else 'CLOSE'} returns to the town {st}")
        # a click or tap on a machine walks there and starts it
        s = cabs[0]; pg.evaluate(f"__sbf.lobby.place({s['x']},{s['z'] + 2.5},Math.PI)"); pg.wait_for_timeout(1200)
        xy = pg.evaluate(f"(async()=>{{const T=__sbf.view.showcase.THREE,v=new T.Vector3({s['x']},1.6,{s['z'] - 1.2}).add(new T.Vector3(...__sbf.lobby.ORG)).project(__sbf.view.showcase.camera);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]}})()")
        pg.touchscreen.tap(*xy) if touch else pg.mouse.click(*xy); pg.wait_for_timeout(2000)
        ok(pg.evaluate("!!document.querySelector('#arcGame iframe')"), f"{tag}: a {'tap' if touch else 'click'} on a machine starts it")
        ok(not errs, f'{tag}: page errors {errs[:3]}')
        c.close()
    b.close()
print(('ok   town cabinets play' if not bad else f'FAIL town cabinets ({len(bad)})')); sys.exit(1 if bad else 0)
