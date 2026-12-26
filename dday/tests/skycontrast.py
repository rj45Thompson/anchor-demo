"""Does a fighter stand out from the sky? He is put 300, 600 and 900 m off in front of each turret, in each part of the run, and pictured with and without him; the exhaust glow and the red mark are off.
contrast = mean luminance difference over the pixels he covers, 0-255; sky = luminance behind him. The old sky (?darksky) against the new; stills; and frame times with the processor slowed 4x.
py -3 dday/tests/skycontrast.py OUTDIR   (needs the graphics card alone)"""
import sys, io, functools, http.server, threading, pathlib, numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]; OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
HOLD = "(t) => { const d = __dday, b = d.battle; clearInterval(window.__hold); window.__hold = setInterval(() => { b.wave = 99; b.t = t; b.damage = 0; b.lull = 0; }, 30); b.t = t; b.enemies.length = 0; }"
PUT = """([st, m]) => { const d = __dday, a = d.S.aim[st], c = Math.cos(a.el), p = [Math.sin(a.az + .3) * c * m, (Math.sin(a.el) + .1) * m, -Math.cos(a.az + .3) * c * m]; d.battle.enemies.length = 0; d.combat.hideGlow = true;
  if (m) d.battle.enemies.push({id: 900 + m, kind: 'bf109', hp: 99, hp0: 99, p, v: [0, 0, 0], nose: [40, 5, -90], out: [0, 0, 0], state: 'away', passes: 9, aim: [0, 0, 0], t: 0, firing: false, ph: 1}); }"""
FT = "(s) => new Promise(r => { const f = []; let l = performance.now(), t0 = l; const g = n => { f.push(n - l); l = n; n - t0 < s * 1000 ? requestAnimationFrame(g) : (f.sort((a, b) => a - b), r([f.reduce((a, b) => a + b) / f.length, f[f.length >> 1], f[Math.floor(f.length * .95)]].map(x => +x.toFixed(1)))); }; requestAnimationFrame(g); })"
lum = lambda b: np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype(float) @ [0.2126, 0.7152, 0.0722]
VIEWS = {'top': (0.6, 0.12), 'ball': (1.2, -0.5), 'tail': (3.1, 0.08)}
def ready(g):   # once an upright page never got here and said nothing: now it says where it stopped, and is opened again once
    for go in (1, 2):
        try: g.wait_for_function('window.__dday && window.__warmDone', timeout=90000, polling=200); return
        except Exception:
            print('STUCK', go, g.evaluate("({game: !!window.__dday, mode: document.body.dataset.mode, hidden: document.hidden, lost: window.__renderer?._isDeviceLost, parts: (window.__warmParts || []).length, last: (window.__warmParts || []).slice(-2)})"), g.said[-5:], flush=True)
            if go == 2: raise
            g.reload()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    pages = {}
    for sky in ('moonlit', 'darksky'):
        for tag, W, H in (('side', 915, 412), ('upright', 412, 915)):
            c = b.new_context(viewport={'width': W, 'height': H}, has_touch=True, is_mobile=True, reduced_motion='reduce'); c.add_init_script("localStorage['dday-18'] = '1'"); g = c.new_page(); errs = []; g.said = []; g.on('console', lambda m, g=g: g.said.append(m.text[:160]) if m.type in ('error', 'warning') else None); g.on('pageerror', lambda e: (errs.append(str(e)), print('PAGE ERROR', e, flush=True)))
            g.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?waves&noclip&nocine&fixedres&nosky&noassist&{sky}'); ready(g); g.wait_for_timeout(800)
            g.tap('#go'); g.wait_for_function('__dday.S.mode === "play"', timeout=30000)
            hide = g.add_style_tag(content='#hud, #hud *, .bandit, .arrow { visibility: hidden !important; }')
            for part, t in (('open', 30), ('storm', 165), ('city', 262)):
                g.evaluate(HOLD, t); g.wait_for_timeout(3500)
                for i, (st, (az, el)) in enumerate(VIEWS.items()):
                    g.keyboard.press(f'Digit{ {"ball": 1, "top": 2, "tail": 3}[st] }'); g.wait_for_function(f'__dday.S.station === "{st}" && !(__dday.S.moving > 0)', timeout=20000); g.evaluate('a => __dday.aimAt(a[0], a[1])', [az, el]); g.wait_for_timeout(700)
                    row = []
                    if tag == 'side':
                        for m in (300, 600, 900):
                            g.evaluate(PUT, [st, m]); g.wait_for_timeout(250); x = g.evaluate("(() => { const d = __dday, V = d.camera.position.constructor, q = new V(...d.battle.enemies[0].p).project(d.camera); return [(q.x + 1) / 2 * innerWidth, (1 - q.y) / 2 * innerHeight]; })()")
                            A = lum(g.screenshot()); g.evaluate(PUT, [st, 0]); g.wait_for_timeout(120); B = lum(g.screenshot()); g.wait_for_timeout(250); C = lum(g.screenshot()); x0, y0 = int(max(0, x[0] - 24)), int(max(0, x[1] - 14)); a, z, w = (q[y0:y0 + 28, x0:x0 + 48] for q in (A, B, C))
                            D = a - z; noise = np.percentile(np.abs(w - z), 97); k = np.abs(D) > max(8, noise * 1.5); body = np.sort(np.abs(D[k]))[::-1] if k.sum() > 6 else np.zeros(1)   # what changed more than the sky itself moves
                            row.append(f'{m} m: {body.mean():.0f}, strongest 30 px {body[:30].mean():.0f} ({(D[k] < 0).mean() * 100 if k.any() else 0:.0f}% darker, {int(k.sum())} px, sky {np.median(z):.0f})')
                        print(sky, part, st, ' | '.join(row), flush=True)
                    g.evaluate(PUT, [st, 300]); g.evaluate('__dday.combat.hideGlow = false'); hide.evaluate('e => e.disabled = true'); g.wait_for_timeout(200); g.screenshot(path=str(OUT / f'{part}-{st}-{tag}-{sky}.png')); hide.evaluate('e => e.disabled = false')
            if tag == 'side': pages[sky] = (c, g)
            else: c.close()
            print(sky, tag, 'errors', errs[:2], flush=True)
    for part, t in (('open', 30), ('city', 262)):
        got = {'darksky': [], 'moonlit': []}
        for r in range(3):
            for sky, (c, g) in pages.items():
                g.bring_to_front(); s = c.new_cdp_session(g); s.send('Emulation.setCPUThrottlingRate', {'rate': 4}); g.evaluate(HOLD, t); g.wait_for_timeout(2500); got[sky].append(g.evaluate(FT, 6)); s.send('Emulation.setCPUThrottlingRate', {'rate': 1}); s.detach()
        print('4x slower', part, got, flush=True)
    b.close()
