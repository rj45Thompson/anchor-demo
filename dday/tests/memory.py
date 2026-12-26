"""Memory at start and after a fight: JS heap, GPU textures/geometries (renderer.info.memory) and an estimate of texture bytes.
py -3 dday/tests/memory.py [W H DPR]"""
import sys, functools, http.server, threading, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
W, H, DPR = (int(x) for x in (sys.argv[1:4] if len(sys.argv) > 3 and sys.argv[1].isdigit() else (915, 412, 1)))
Q_ = """() => { const d = __dday, m = d.renderer.info.memory; const seen = new Set(); let bytes = 0, big = [];
  let root = d.camera; while (root.parent) root = root.parent;
  root.traverse((o) => { for (const mat of [].concat(o.material || [])) for (const k in mat) { const t = mat[k]; if (t && t.isTexture && t.image && !seen.has(t)) { seen.add(t); const w = t.image.width || t.image.videoWidth || 0, h = t.image.height || t.image.videoHeight || 0; const b = w * h * 4 * (t.generateMipmaps ? 1.33 : 1); bytes += b; if (b > 8e6) big.push([k, w, h]); } } });
  return {heapMB: Math.round(performance.memory.usedJSHeapSize / 1e6), textures: m.textures, geometries: m.geometries, texMB: Math.round(bytes / 1e6), big, canvas: [d.renderer.domElement.width, d.renderer.domElement.height]}; }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-precise-memory-info'])
    ctx = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=DPR, has_touch='touch' in sys.argv, is_mobile='touch' in sys.argv); ctx.add_init_script("localStorage['dday-18']='1'")
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('crash', lambda: print('PAGE CRASHED'))
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?waves&noclip&nocine&fixedres'); pg.wait_for_function('window.__dday', timeout=180000); pg.wait_for_timeout(1500)
    print('title ', pg.evaluate(Q_))
    pg.evaluate('__dday.start()'); pg.wait_for_function('__dday.battle.enemies.length >= 3', timeout=180000); pg.wait_for_timeout(3000)
    print('fight ', pg.evaluate(Q_), errs)
    b.close()
