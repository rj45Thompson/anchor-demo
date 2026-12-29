"""What the sky costs: two copies of the game in one browser, taking turns (old, new, old, new ...), uncapped, each scene held still at the same second. A frame from its start until the graphics card has finished it, and how much of that was the processor.
py -3 dday/tests/skycost.py <old root> [W H DPR] [rounds 5] [city: only that scene]   (needs a gpu turn)"""
import functools, http.server, pathlib, statistics as st, sys, threading
from playwright.sync_api import sync_playwright
ROOTS = {'old': sys.argv[1], 'new': str(pathlib.Path(__file__).resolve().parents[2])}; W, H, D = (int(x) for x in sys.argv[2:5]) if len(sys.argv) > 4 else (844, 390, 2); N = int(sys.argv[5]) if len(sys.argv) > 5 else 5
class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
MEASURE = """async () => { const raf = window.__raf, Q = __dday.renderer.backend.device.queue, all = [], cpu = []; window.__held = []; await new Promise(raf); await new Promise(raf); let t = performance.now();
  for (let i = 0; i < 100; i++) { const q = __held; __held = []; await Q.onSubmittedWorkDone(); const a = performance.now(); t += 16.7; for (const f of q) f(t); const b = performance.now(); await Q.onSubmittedWorkDone(); if (i > 15) { all.push(performance.now() - a); cpu.push(b - a); } }
  const q = __held; window.__held = null; for (const f of q) raf(f); const mid = (a) => a.sort((x, y) => x - y)[a.length >> 1]; return [mid(all), mid(cpu)]; }"""   # each frame is asked for, and waited for until the graphics card has finished it
HOLD = """([stage, t, aim, last, ball]) => { clearInterval(window.__h); const d = __dday; if (last) { d.battle.guard.n = 5; } if (ball && d.S.station !== 'ball') d.moveTo('ball'); const g = d.battle.guard; window.__h = setInterval(() => { d.battle.damage = 0; if (last) d.battle.enemies.length = 0; if (g.stage === stage && g.t >= t) { g.t = t; if (aim) d.aimAt(...aim); } }, 0); }"""
SCENES = [('calm', .5, [0, -.12]), ('drop', .6, None), ('drop', 1.4, None), ('fight', 2, [-.907, -.02]), ('fight', 2.5, [.7, -.1])]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    pages = {}
    for k, r in ROOTS.items():
        s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=r)); threading.Thread(target=s.serve_forever, daemon=True).start()
        c = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=D, has_touch=W < 1000, is_mobile=W < 1000); c.add_init_script("window.__raf = window.requestAnimationFrame.bind(window); window.__held = null; window.requestAnimationFrame = (f) => window.__held ? (__held.push(f), 0) : __raf(f); { let r = 1944; Math.random = () => (r = (r * 16807) % 2147483647) / 2147483647; } localStorage['dday-18'] = '1'; for (const k of ['reel', 'intro', 'load']) localStorage['dday-seen-' + k] = '1'"); g = pages[k] = c.new_page()
        g.goto(f'http://127.0.0.1:{s.server_address[1]}/dday/?noclip&fixedres&test=1'); g.wait_for_function('window.__dday && window.__warmDone', timeout=150000)
    def turns(name):
        got = {k: [] for k in pages}
        for i in range(N):
            for k in (list(pages) if i % 2 == 0 else list(pages)[::-1]): pages[k].bring_to_front(); got[k].append(pages[k].evaluate(MEASURE))
        o, n = ([st.median(x[j] for x in got[k]) for j in (0, 1)] for k in ('old', 'new')); print(f'{W}x{H}@{D} {name:10s} frame old {o[0]:5.2f} ms, new {n[0]:5.2f} ms ({n[0] - o[0]:+.2f}) | processor old {o[1]:5.2f}, new {n[1]:5.2f} ({n[1] - o[1]:+.2f}) | middle of the {N} differences {st.median(y[0] - x[0] for x, y in zip(got['old'], got['new'])):+.2f}', flush=True)
    if 'city' in sys.argv: SCENES = []
    else: turns('title')
    for g in pages.values(): g.bring_to_front(); g.evaluate('__dday.start()'); g.wait_for_timeout(300)
    for i, s in enumerate(SCENES + [('fight', 2, [.5, -.08], True, True)]):
        for k, g in pages.items():
            g.bring_to_front(); g.evaluate("(() => { clearInterval(window.__h); if (%d) { const b = __dday.battle; b.guard.stage = 'calm'; b.guard.t = 2; b.enemies.length = 0; } })()" % (len(s) > 3)); g.evaluate(HOLD, [*s, *[None] * (5 - len(s))]); g.wait_for_function(f"__dday.battle.guard.stage === '{s[0]}' && __dday.battle.guard.t >= {s[1]} - .01", timeout=60000); g.wait_for_timeout(400)
        turns(('city ' if len(s) > 3 else s[0] + ' ') + str(s[1]))
    b.close()
