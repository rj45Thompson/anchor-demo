"""Stills for clarity, this checkout against others: the same three fighters held 300, 600 and 1000 m off beside the gunsight, on a phone both ways up and on a PC; and a still from free play.
py -3 dday/tests/clearstills.py OUTDIR [other checkout ...]   (needs a turn)"""
import sys, functools, http.server, threading, pathlib
from playwright.sync_api import sync_playwright
OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True); ROOTS = [('new', str(pathlib.Path(__file__).resolve().parents[2]))] + [('old', r) for r in sys.argv[2:]]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
HOLD = """() => { const d = __dday, at = [[-.2, .02, 300], [.17, .1, 600], [-.04, .15, 1000]]; window.__hold = true; const f = () => { if (!window.__hold) return; const a = d.S.aim[d.S.station], b = d.battle; b.damage = 0;
  while (b.enemies.length < 3) b.enemies.push({...structuredClone(b.enemies[0] || {kind: 'bf109', hp: 9, state: 'run', passes: 9, aim: [0, 0, 0], t: 0, firing: false, ph: 1}), id: 9000 + b.enemies.length});
  b.enemies.slice(0, 3).forEach((e, i) => { const [x, y, r] = at[i], az = a.az + x, el = a.el + y; e.p = [Math.sin(az) * Math.cos(el) * r, Math.sin(el) * r, -Math.cos(az) * Math.cos(el) * r]; e.v = e.nose = [Math.cos(az) * 60, 0, Math.sin(az) * 60]; e.state = 'run'; e.hp = 9; e.firing = false; }); requestAnimationFrame(f); }; f(); }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
    for tag, W, H, touch in (('upright', 390, 844, True), ('side', 844, 390, True), ('pc', 1280, 720, False)):
        for who, root in ROOTS:
            srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=root)); threading.Thread(target=srv.serve_forever, daemon=True).start()
            c = b.new_context(viewport={'width': W, 'height': H}, has_touch=touch, is_mobile=touch, device_scale_factor=2 if touch else 1); c.add_init_script("localStorage['dday-18'] = '1'"); g = c.new_page(); errs = []; g.on('pageerror', lambda e: errs.append(str(e)))
            g.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?waves&noclip&nocine&fixedres', wait_until='commit'); g.wait_for_function('window.__dday && window.__warmDone', timeout=240000)
            (g.tap if touch else g.click)('#go'); g.wait_for_function("__dday.S.mode === 'play'"); g.wait_for_timeout(1200); g.evaluate("document.querySelector('#stations button[data-st=top]').click()"); g.wait_for_timeout(3000); g.screenshot(path=str(OUT / f'{tag}-{who}-start.png'))
            g.evaluate("__dday.aimAt(.7, .35)"); g.wait_for_timeout(1500); g.evaluate(HOLD); g.wait_for_timeout(1500); g.screenshot(path=str(OUT / f'{tag}-{who}-held.png'))
            g.evaluate("window.__hold = false; document.querySelector('#skip').hidden = false"); g.wait_for_timeout(60); g.screenshot(path=str(OUT / f'{tag}-{who}-skip.png'))
            boxes = g.evaluate("""() => { document.querySelector('#skip').hidden = false; const o = {}; document.querySelector('#goal').hidden || (document.querySelector('#skip').hidden = true); for (const s of ['#gauges', '#stations', '#skip', '#tPause', '#tFire', '#tZoom', '#stName', '#calls', '#goal', '#officer', '#guncam']) { const r = document.querySelector(s).getBoundingClientRect(); if (r.width) o[s] = [r.left, r.top, r.right, r.bottom].map(Math.round); } return o; }"""); k = list(boxes)
            hit = [f'{x} on {y}' for i, x in enumerate(k) for y in k[i + 1:] if boxes[x][0] < boxes[y][2] and boxes[y][0] < boxes[x][2] and boxes[x][1] < boxes[y][3] and boxes[y][1] < boxes[x][3]]
            print(tag, who, 'pieces on top of each other:', hit or 'none', '| off screen:', [x for x in k if boxes[x][0] < 0 or boxes[x][1] < 0 or boxes[x][2] > W or boxes[x][3] > H] or 'none', '| errors', errs[:2], boxes, flush=True); c.close()
    b.close()
