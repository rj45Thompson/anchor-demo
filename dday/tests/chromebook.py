"""A Chromebook (1366x768, mouse, plain screen) gets the light picture: py -3 dday/tests/chromebook.py [other folder to compare with] [folder for pictures]
Frames are not held back to the screen's 60, so the numbers of two folders can be compared on any PC. Exit 1: an error in the page, or the light picture is not on."""
import sys, functools, http.server, threading, pathlib
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).resolve().parents[2]; OUT = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else None; bad = 0
UA = 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
MEASURE = "async () => { const t0 = performance.now(); let n = 0; await new Promise(r => { const f = () => { n++; performance.now() - t0 < 5000 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); }); return Math.round(n / 5); }"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--disable-frame-rate-limit', '--disable-gpu-vsync', '--mute-audio'])
    for root in [HERE] + ([pathlib.Path(sys.argv[1])] if len(sys.argv) > 1 else []):
        srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(root))); threading.Thread(target=srv.serve_forever, daemon=True).start()
        ctx = b.new_context(viewport={'width': 1366, 'height': 768}, device_scale_factor=1, user_agent=UA); ctx.add_init_script("localStorage['dday-18']='1'"); pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?waves&noclip&nocine'); pg.wait_for_function('window.__dday', timeout=120000); pg.wait_for_timeout(1500); pg.evaluate('__dday.start()'); pg.wait_for_timeout(9000)
        fps = [pg.evaluate(MEASURE), pg.evaluate(MEASURE)]; r = pg.evaluate("({webgpu: !!__dday.renderer.backend.isWebGPUBackend, smoothing: __dday.renderer.samples ?? null, pixels: __dday.renderer.getPixelRatio()})")
        light = pg.evaluate("import('./js/weak.js').then(m => m.LIGHT, () => 'no such part')"); print(root.name, 'pictures a second', fps, r, 'light picture:', light, 'errors:', errs[:3] or 'none', flush=True)
        if OUT: OUT.mkdir(parents=True, exist_ok=True); pg.screenshot(path=str(OUT / f'{root.name}.png'))
        if root == HERE: bad = bool(errs) or light is not True
        ctx.close(); srv.shutdown()
    b.close()
sys.exit(int(bad))
