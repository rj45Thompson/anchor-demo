"""The newsreel's source line and its Skip button stand side by side, whole and in view, at phone sizes and on a PC.   py -3 dday/tests/reelcap.py <folder>   (needs a gpu turn)"""
import functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright
OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True); bad = 0
class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(pathlib.Path(__file__).resolve().parents[2]))); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
    for w, h, touch in ((390, 780, 1), (360, 640, 1), (844, 390, 1), (667, 375, 1), (1280, 720, 0)):
        c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2 if touch else 1, has_touch=bool(touch), is_mobile=bool(touch)); c.add_init_script("localStorage['dday-18'] = '1'"); g = c.new_page()
        g.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/'); g.wait_for_function("performance.getEntriesByName('dday ready').length", timeout=120000); g.wait_for_timeout(200); (g.tap if touch else g.click)('#go')
        g.wait_for_function('document.body.dataset.mode === "clip" && document.querySelector("#reel video").currentTime > 1.2', timeout=20000); g.screenshot(path=str(OUT / f'reel-{w}x{h}.png'))
        r = g.evaluate("""(() => { const q = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); }, t = document.createRange(); t.selectNodeContents(document.querySelector('#reel p')); const v = document.querySelector('#reel video'), b = v.getBoundingClientRect(), k = Math.min(b.width / v.videoWidth, b.height / v.videoHeight), W = v.videoWidth * k, H = v.videoHeight * k;
          return {text: q(t), button: q(document.querySelector('#reel .btn')), film: [b.left + (b.width - W) / 2, b.top + (b.height - H) / 2, b.left + (b.width + W) / 2, b.top + (b.height + H) / 2].map(Math.round)}; })()""")
        t, k, f = r['text'], r['button'], r['film']; hit = lambda a, b: a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]
        ok = not hit(t, k) and not hit(t, f) and all(q[0] >= 0 and q[1] >= 0 and q[2] <= w and q[3] <= h for q in (t, k)); bad += not ok; print('ok  ' if ok else 'FAIL', f'{w}x{h}', r, 'button on the film' if hit(k, f) else '', flush=True); c.close()
    b.close()
sys.exit(bool(bad))
