"""Stills of the flak bursts, the hits on the turret and the Fire button, this checkout against another: several ages of each in one picture.
py -3 dday/tests/burststills.py OUTDIR [other checkout ...]   (needs a turn)"""
import sys, functools, http.server, threading, pathlib
from playwright.sync_api import sync_playwright
OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True); ROOTS = [('new', str(pathlib.Path(__file__).resolve().parents[2]))] + [('old', r) for r in sys.argv[2:]]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
QUIET = "() => { const d = __dday; setInterval(() => { d.battle.enemies.length = 0; d.battle.damage = 0; d.battle.wave = 99; }, 10); d.combat.clear(); d.hits.clear(); }"
AT = "const c = __dday.camera, at = (x, y, z) => c.position.clone().set(x, y, -z).applyMatrix4(c.matrixWorld).toArray();"
# oldest first; the screenshot comes right after the youngest
FLAK = "async () => { " + AT + " const w = (ms) => new Promise(r => setTimeout(r, ms)); __dday.combat.flak(at(-120, 50, 420), false); await w(1100); __dday.combat.flak(at(-10, 95, 420), false); await w(650); __dday.combat.flak(at(90, 30, 420), false); await w(330); __dday.combat.flak(at(30, -20, 420), false); await w(50); }"
HIT = "async () => { " + AT + " const w = (ms) => new Promise(r => setTimeout(r, ms)); __dday.hits.hit(at(-400, 60, 100), 1); await w(1300); __dday.hits.hit(at(400, 160, 100), .5); await w(450); __dday.hits.hit(at(300, -200, 100), .5); await w(40); }"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
    for tag, W, H, touch in (('upright', 390, 844, True), ('pc', 1280, 720, False)):
        for who, root in ROOTS:
            srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=root)); threading.Thread(target=srv.serve_forever, daemon=True).start()
            c = b.new_context(viewport={'width': W, 'height': H}, has_touch=touch, is_mobile=touch, device_scale_factor=2 if touch else 1); c.add_init_script("localStorage['dday-18'] = '1'"); g = c.new_page(); errs = []; g.on('pageerror', lambda e: errs.append(str(e)[:160]))
            g.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?waves&noclip&nocine&fixedres', wait_until='commit'); g.wait_for_function('window.__dday && window.__warmDone', timeout=240000)
            (g.tap if touch else g.click)('#go'); g.wait_for_function("__dday.S.mode === 'play'"); g.wait_for_timeout(1500); g.evaluate("__dday.aimAt(.7, .35)"); g.evaluate(QUIET); g.wait_for_timeout(2500)
            for name, run in (('flak', FLAK), ('hits', HIT)):
                g.evaluate(run); g.screenshot(path=str(OUT / f'{tag}-{who}-{name}.png')); g.wait_for_timeout(700); g.screenshot(path=str(OUT / f'{tag}-{who}-{name}-later.png')); g.wait_for_timeout(5500)
            if touch:
                g.screenshot(path=str(OUT / f'fire-{who}-rest.png'))
                q = g.evaluate("(() => { const r = document.querySelector('#tFire').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()"); cdp = c.new_cdp_session(g)
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': q[0], 'y': q[1]}]}); g.wait_for_timeout(250)
                print('Fire held:', g.evaluate("[document.querySelector('#tFire').classList.contains('down'), __dday.S.firing]")); g.screenshot(path=str(OUT / f'fire-{who}-held.png')); cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
            print(tag, who, 'errors', errs[:2] or 'none'); sys.stdout.flush(); c.close(); srv.shutdown()
    b.close()
