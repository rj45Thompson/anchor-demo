"""Profile D-Day on this GPU with a control: py -3 dday/tests/prof.py [W H DPR] [flags...]  (run inside your GPU turn).
Per setting: fps over 6 s, JS ms per frame (the step + submit), and GPU ms per frame from timestamps. Settings are URL flags or runtime hides."""
import sys, functools, http.server, threading, pathlib, json
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
W, H, DPR = (int(x) for x in sys.argv[1:4]) if len(sys.argv) > 3 else (915, 412, 1)
SETTINGS = [s.split('+') for s in (sys.argv[4:] or ['base'])]
MEASURE = """async () => { const r = __dday.renderer, pf = __dday.prof || {frames: 0, step: 0, render: 0}; const f0 = pf.frames, s0 = pf.step, r0 = pf.render, m0 = pf.mark || 0; let n = 0, t0 = performance.now();
  await new Promise(res => { const f = () => { n++; if (performance.now() - t0 < 6000) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
  const fr = pf.frames - f0 || 1; return {fps: +(n / ((performance.now() - t0) / 1000)).toFixed(1), stepMs: +((pf.step - s0) / fr).toFixed(2), renderMs: +((pf.render - r0) / fr).toFixed(2), markMs: +(((pf.mark || 0) - m0) / fr).toFixed(2), items: r.info.render.calls, tris: r.info.render.triangles}; }"""
HIDE = {'noplanes': 'for (const f of __dday.friends) f.g.visible = false; for (const f of __dday.fighters) f.g.visible = false; __dday.battle.enemies.length = 0;',
        'nofire': '__dday.rounds.live.length = 0;'}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu-benchmarking', '--enable-features=WebGPUDeveloperFeatures', '--enable-dawn-features=allow_unsafe_apis'])
    for flags in SETTINGS:
        url = [f for f in flags if f not in ('base', 'drs', 'touch', 'ts') and f not in HIDE]
        q = 'noclip&nocine&perf=' + ','.join(url + (['ts'] if 'ts' in flags else [])) + ('' if 'drs' in flags else '&fixedres')
        cp = b.new_page(); cp.set_content('<canvas id=c width=300 height=200></canvas>')
        ctl = cp.evaluate("""async () => { const g = document.getElementById('c').getContext('webgl2'); let n = 0, t0 = performance.now(); await new Promise(r => { const f = () => { g.clearColor(Math.random(), 0, 0, 1); g.clear(g.COLOR_BUFFER_BIT); n++; if (performance.now() - t0 < 2500) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); }); return +(n / 2.5).toFixed(1); }""")
        cp.close()
        ctx = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=DPR, has_touch='touch' in flags, is_mobile='touch' in flags); ctx.add_init_script("localStorage['dday-18']='1'")
        pg = ctx.new_page(); pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?' + q)
        pg.wait_for_function('window.__dday', timeout=180000); pg.wait_for_timeout(1500)
        pg.evaluate('__dday.start()'); pg.wait_for_timeout(8000)
        for f in flags:
            if f in HIDE: pg.evaluate(HIDE[f])
        pg.wait_for_timeout(1000)
        print('+'.join(flags).ljust(30), 'control', ctl, pg.evaluate(MEASURE), flush=True)
        ctx.close()
    b.close()
