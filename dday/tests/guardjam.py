"""The guard raid's jam in the real page: FIRE turns into the clutch, nothing lies over the picture, letting go and holding again for 0.8 s clears it; Shift on a PC; FIRE on a phone with two gunners.
py -3 dday/tests/guardjam.py   (needs a turn)   exit 0 = all hold"""
import sys, functools, http.server, threading, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
bad = []
def check(ok, msg):
    print(('ok   ' if ok else 'FAIL ') + msg, flush=True)
    if not ok: bad.append(msg)
JAM = "(() => { const g = __dday.S.guns[__dday.S.station]; Object.assign(g, {heat: 1, locked: true, jam: null, called: false}); })()"
LOCKED = "__dday.S.guns[__dday.S.station].locked"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
    def fight(ctx):
        ctx.add_init_script("localStorage['dday-18']='1'"); pg = ctx.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)))
        pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?noclip'); pg.wait_for_function('window.__dday && window.__warmDone', timeout=240000); return pg
    IN = '__dday.S.mode === "play" && __dday.battle.guard.stage === "fight" && !document.body.classList.contains("cine")'
    for name, vp in (('sideways', (844, 390)), ('upright', (390, 844))):
        ctx = b.new_context(viewport={'width': vp[0], 'height': vp[1]}, device_scale_factor=2, has_touch=True, is_mobile=True); pg = fight(ctx); pg.tap('#go'); pg.wait_for_function(IN, timeout=60000)
        r = pg.evaluate("(() => { const r = document.querySelector('#tFire').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()")
        cdp = ctx.new_cdp_session(pg); down = lambda: cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': r[0], 'y': r[1]}]}); up = lambda: cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        down(); pg.wait_for_timeout(500); pg.evaluate(JAM); pg.wait_for_timeout(1500)
        check(pg.evaluate(LOCKED), f'{name}: the finger that was on FIRE when she jammed does not clear it')
        check(pg.inner_text('#tFire').lower() == 'clutch' and 'JAMMED: hold' in pg.inner_text('#jamLine') and pg.evaluate("document.querySelector('#jam').hidden"), f'{name}: FIRE reads CLUTCH, one line at it, no plate')
        a = pg.evaluate("(() => { const r = document.querySelector('#jamLine').getBoundingClientRect(); return [r.width * r.height / innerWidth / innerHeight, r.left >= 0 && r.right <= innerWidth, r.bottom <= document.querySelector('#tFire').getBoundingClientRect().top + 2]; })()")
        check(a[0] < 0.02 and a[1] and a[2], f'{name}: the line takes {a[0] * 100:.1f} % of the picture, inside it and above the button')
        up(); pg.wait_for_timeout(150); down(); pg.wait_for_timeout(400); early = pg.evaluate(LOCKED)
        try: pg.wait_for_function('!' + LOCKED, timeout=1500)
        except Exception: pass
        n = pg.evaluate("__dday.S.guns[__dday.S.station].ammo"); pg.wait_for_timeout(600)
        check(early and not pg.evaluate(LOCKED) and pg.evaluate("__dday.S.guns[__dday.S.station].ammo") < n, f'{name}: pressed again and held it clears, and she fires on')
        check(pg.inner_text('#tFire').lower() == 'fire' and pg.evaluate("document.querySelector('#jamLine').hidden"), f'{name}: and the button is FIRE again'); up()
        check(not pg.errs, f'{name}: no errors ' + ' | '.join(pg.errs[:3])); ctx.close()
    ctx = b.new_context(viewport={'width': 1280, 'height': 720}); pg = fight(ctx); pg.click('#go'); pg.wait_for_function(IN, timeout=60000); pg.evaluate(JAM); pg.wait_for_timeout(400)
    check('SHIFT' in pg.inner_text('#jamLine') and pg.evaluate("document.querySelector('#jam').hidden"), 'PC: the line says SHIFT'); pg.keyboard.down('ShiftLeft')
    try: pg.wait_for_function('!' + LOCKED, timeout=2000)
    except Exception: pass
    pg.keyboard.up('ShiftLeft'); check(not pg.evaluate(LOCKED) and not pg.errs, 'PC: Shift held clears it'); ctx.close()
    ctx = b.new_context(viewport={'width': 1280, 'height': 720}); ctx.add_init_script('''window.__ddayPhonePad = { start: async (o) => {
          window.__buzz = [];
          let n = 0;
          const pad = () => ({connected: false, vibrationActuator: {seat: n++, playEffect(t, q) { window.__buzz.push([this.seat, q.duration]); }}, axes: [0, 0, 0, 0], buttons: Array.from({length: 17}, () => ({pressed: false}))});
          const p = {code: 'TEST', pads: new Map([[0, pad()], [1, pad()]]), drawQR(c) { c.width = c.height = 32; }, close() {}};
          window.__join = (i) => { p.pads.get(i).connected = true; o.onJoin(); };
          window.__pads = p.pads; return p; } };''')
    pg = fight(ctx); pg.click('#two'); pg.wait_for_function('window.__pads'); pg.wait_for_timeout(500); pg.evaluate('__join(0); __join(1)'); pg.wait_for_timeout(300); pg.click('#coopGo'); pg.wait_for_function('__dday.coop.on && __dday.S.mode === "play" && __dday.battle.guard?.stage === "fight"', timeout=60000)
    pg.evaluate('Object.assign(__dday.coop.gunners[1].gun, {heat: 1, locked: true, jam: null})'); pg.wait_for_timeout(500); check('JAMMED: hold FIRE' in pg.inner_text('#coopHud') or 'JAMMED: HOLD FIRE' in pg.inner_text('#coopHud').upper(), 'two gunners: the plate says hold FIRE')
    pg.evaluate('__pads.get(1).buttons[0].pressed = true')
    try: pg.wait_for_function('!__dday.coop.gunners[1].gun.locked', timeout=2500)
    except Exception: pass
    check(not pg.evaluate('__dday.coop.gunners[1].gun.locked') and not pg.errs, 'two gunners: FIRE held clears it, no lever ' + ' | '.join(pg.errs[:3])); ctx.close(); b.close()
sys.exit(1 if bad else 0)
