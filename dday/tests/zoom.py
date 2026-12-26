"""The brass gunsight zoom: held it closes in 2.5x and lets go again, by the round button on a phone and by right mouse / Z on a PC; the fighter's mark stays on him; off during a jam.
py -3 dday/tests/zoom.py OUTDIR"""
import sys, functools, http.server, threading, pathlib, math
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
bad = []
def check(ok, msg):
    print(('ok   ' if ok else 'FAIL ') + msg, flush=True)
    if not ok: bad.append(msg)
PLACE = """() => { const d = __dday, b = d.battle, c = d.camera, V = c.position.constructor, dir = new V(); b.wave = 99; b.damage = 0; c.getWorldDirection(dir);
  const at = c.position.clone().addScaledVector(dir, 420); at.y += 12; b.enemies.length = 0;
  b.enemies.push({id: 901, kind: 'bf109', hp: 99, p: [at.x, at.y, at.z], v: [3, 0, 0], out: [3, 0, 0], state: 'away', passes: 9, aim: [0, 0, 0], t: 0, firing: false, ph: 1}); }"""
T = 'Math.tan(__dday.camera.fov * Math.PI / 360)'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    for tag, w, h, touch in (('phone', 915, 412, True), ('upright', 412, 915, True), ('pc', 1280, 720, False)):
        ctx = b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch); ctx.add_init_script("localStorage['dday-18']='1'")
        pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?waves&noclip&nocine&fixedres&nosky'); pg.wait_for_function('window.__dday && window.__warmDone', timeout=240000); pg.wait_for_timeout(800)
        pg.evaluate('document.querySelector("#go").click()'); pg.wait_for_function('__dday.S.mode === "play"', timeout=30000); pg.wait_for_timeout(1500)
        pg.evaluate(PLACE); pg.wait_for_timeout(600); wide = pg.evaluate(T); pg.screenshot(path=str(OUT / f'{tag}-0-wide.png'))
        off = pg.evaluate('''async () => { const d = __dday, V = d.camera.position.constructor; let m = 0; for (let i = 0; i < 40; i++) { await new Promise(r => requestAnimationFrame(r));
          const e = d.battle.enemies[0], q = new V(...e.p).project(d.camera), b = [...document.querySelectorAll('.bandit')].find(x => !x.hidden); if (!b) return 999; const r = b.getBoundingClientRect();
          m = Math.max(m, Math.hypot(r.x + r.width / 2 - (q.x + 1) / 2 * innerWidth, r.y + r.height / 2 - (1 - q.y) / 2 * innerHeight)); } return Math.round(m); }''')
        check(off <= 8, f'{tag}: the red mark stays on the fighter (worst {off} px off over a pulse)')
        def press(on):
            if touch: pg.evaluate("(on) => { const z = document.querySelector('#tZoom'); z.setPointerCapture = () => {}; z.dispatchEvent(new PointerEvent(on ? 'pointerdown' : 'pointerup', {pointerId: 7, bubbles: true})); }", on)
            else: (pg.keyboard.down if on else pg.keyboard.up)('KeyZ')
        if touch:
            hit = pg.evaluate("() => { const r = document.querySelector('#tZoom').getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return [e && e.id, Math.round(r.width)]; }")
            over = pg.evaluate("() => { const q = document.querySelector('#tZoom').getBoundingClientRect(); return ['#tFire', '#tPause', '#stations', '#gauges', '#officer'].filter(s => { const e = document.querySelector(s); if (!e || getComputedStyle(e).visibility === 'hidden') return false; const r = e.getBoundingClientRect(); return r.width && !(r.right <= q.left || q.right <= r.left || r.bottom <= q.top || q.bottom <= r.top); }); }")
            check(hit[0] == 'tZoom' and hit[1] >= 56, f'{tag}: the zoom button is on top and {hit[1]} px wide'); check(not over, f'{tag}: it covers no other control {over}')
        press(True); pg.wait_for_timeout(900); pg.evaluate(PLACE); pg.wait_for_timeout(250); near = pg.evaluate(T); pg.screenshot(path=str(OUT / f'{tag}-1-zoom.png'))
        ret = pg.evaluate('''async () => { const d = __dday, V = d.camera.position.constructor; let m = 0; const r = document.querySelector('#scope .ret'); d.fire(true);
          for (let i = 0; i < 40; i++) { await new Promise(q => requestAnimationFrame(q)); const a = d.S.aim[d.S.station], c = Math.cos(a.el), b = r.getBoundingClientRect();
            const p = new V(Math.sin(a.az) * c, Math.sin(a.el), -Math.cos(a.az) * c).add(d.camera.position).project(d.camera); if (b.width < 100) { d.fire(false); return 999; }
            m = Math.max(m, Math.hypot(b.x + b.width / 2 - (p.x + 1) / 2 * innerWidth, b.y + b.height / 2 - (1 - p.y) / 2 * innerHeight)); } d.fire(false); return Math.round(m); }''')
        check(ret <= 4, f'{tag}: the reticle is there and lies on the guns\' line while they fire (worst {ret} px off)')
        check(tag != 'pc' or pg.evaluate("document.querySelector('#guncam').hidden || getComputedStyle(document.querySelector('#guncam')).visibility === 'hidden'"), f'{tag}: the gun camera picture is off')
        check(2.3 < wide / near < 2.6, f'{tag}: held, the view closes in {wide / near:.2f}x')
        press(False); pg.wait_for_timeout(900); check(abs(pg.evaluate(T) / wide - 1) < 0.03, f'{tag}: let go, it opens again')
        pg.evaluate('Object.assign(__dday.S.guns[__dday.S.station], {locked: true, heat: 1})'); pg.wait_for_timeout(300); press(True); pg.wait_for_timeout(500)
        check(not pg.evaluate('__dday.S.zoom'), f'{tag}: no zoom while a jam has the hands'); press(False)
        check(not errs, f'{tag}: no errors ' + ' | '.join(errs[:2])); ctx.close()
    b.close()
sys.exit(1 if bad else 0)
