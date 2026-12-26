"""What makes the triangle count jump from about 86k to 1.1M when the storm starts (battle clock about 37 s)?
Visible meshes by triangles before and after. py -3 dday/tests/storm37.py"""
import functools, http.server, threading, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
JS = """() => { const d = __dday; let root = d.camera; while (root.parent) root = root.parent; const rows = [];
  const vis = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  root.traverse((o) => { if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !vis(o)) return; const g = o.geometry; if (!g) return; const pos = g.attributes && g.attributes.position;
    const n = (g.index ? g.index.count / 3 : pos ? pos.count / 3 : 0) * (o.isInstancedMesh ? o.count : 1); if (n < 5000) return;
    let top = o; while (top.parent && top.parent !== root) top = top.parent;
    rows.push([Math.round(n), o.type + (o.isInstancedMesh ? ' x' + o.count : ''), g.type, pos ? pos.count : 0, o.material ? o.material.type : '-', (o.material && o.material.name) || '', top.name || top.type, o.renderOrder]); });
  rows.sort((a, b) => b[0] - a[0]); return {tris: d.renderer.info.render.triangles, rows: rows.slice(0, 8)}; }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    ctx = b.new_context(viewport={'width': 915, 'height': 412}, has_touch=True, is_mobile=True); ctx.add_init_script("localStorage['dday-18']='1'")
    pg = ctx.new_page(); pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?waves&noclip&nocine'); pg.wait_for_function('window.__dday', timeout=240000); pg.wait_for_timeout(1500)
    pg.evaluate('__dday.start()'); pg.wait_for_timeout(2000); pg.evaluate('__dday.battle.wave = 99; __dday.battle.enemies.length = 0')
    for t in (30, 41):
        pg.evaluate(f'__dday.battle.t = {t}'); pg.wait_for_timeout(3500)
        r = pg.evaluate(JS); print(f'--- battle.t ~ {t}: renderer.info triangles {r["tris"]}')
        for row in r['rows']: print('   ', row)
    b.close()
