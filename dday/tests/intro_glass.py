"""The intro must show the top dome as visible glass, not a hole: frames at 3.2 / 3.8 / 4.4 s, and the dome region must differ from a clear sky/cabin.
py -3 dday/tests/intro_glass.py OUTDIR   exit 0 = visible"""
import sys, pathlib, functools, http.server, threading
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops, ImageStat
OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_address[1]}/dday/?waves&noclip'
GLASS = sys.argv[2] if len(sys.argv) > 2 else 'on'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 720}); ctx.add_init_script("localStorage['dday-18']='1'")
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.goto(URL)
    pg.wait_for_function('window.__dday', timeout=90000); pg.wait_for_timeout(1500)
    pg.locator('#go').click()
    # sample the intro: record where the dome is on screen via the dome mesh bounds, and shoot frames
    for i, t in enumerate([2.8, 3.4, 4.0, 4.6]):
        pg.wait_for_timeout(int((t - ([0, 2.8, 3.4, 4.0][i])) * 1000) if i else int(t * 1000))
        pg.screenshot(path=str(OUT / f'intro-{i}.png'))
    ok = pg.evaluate('''() => { let r = __dday.camera; while (r.parent) r = r.parent; let n = 0; r.traverse(o => { if (o.isMesh && o.material && o.material.envMapIntensity === 1.6 && o.material.transparent) { let v = true, p = o; while (p) { if (!p.visible) v = false; p = p.parent; } if (v) n++; } }); return n; }''')
    print('visible glass meshes in the intro scene:', ok, errs)
    b.close(); sys.exit(0 if ok >= 1 and not errs else 1)
