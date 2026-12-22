"""Frame rate in play on this machine's GPU: py -3 dday/tests/fps.py [W H DPR]   prints fps, draw calls, triangles"""
import sys, functools, http.server, threading, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
W, H, DPR = (int(x) for x in (sys.argv[1:4] if len(sys.argv) > 3 else (915, 412, 2)))
PERF = sys.argv[4] if len(sys.argv) > 4 else ''
MEASURE = """async () => { const t0 = performance.now(); let n = 0; await new Promise(res => { const f = () => { n++; if (performance.now() - t0 < 5000) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); }); const i = __dday.renderer.info.render; return {fps: +(n / 5).toFixed(1), calls: i.calls, tris: i.triangles}; }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    ctx = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=DPR, has_touch=W < 1000, is_mobile=W < 1000); ctx.add_init_script("localStorage['dday-18']='1'")
    pg = ctx.new_page(); pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?noclip&nocine&perf={PERF}'); pg.wait_for_function('window.__dday', timeout=120000); pg.wait_for_timeout(1500)
    pg.evaluate('__dday.start()'); pg.wait_for_timeout(6000)
    print(W, H, DPR, 'play:', pg.evaluate(MEASURE), 'enemies', pg.evaluate('__dday.battle.enemies.length'), 'drs', pg.evaluate('[__dday.drs.i, __dday.renderer.getPixelRatio()]'))
    print('  then', pg.evaluate(MEASURE), pg.evaluate('[__dday.drs.i, __dday.renderer.getPixelRatio()]'))
    for pr in ():
        pg.evaluate(f'__dday.renderer.setPixelRatio({pr}); dispatchEvent(new Event("resize"))'); pg.wait_for_timeout(1500)
        print('  pixelRatio', pr, pg.evaluate(MEASURE))
    b.close()
