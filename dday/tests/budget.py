"""Render budget, independent of how busy the machine is: triangles and draw items in the scene a frame draws, in the first wave.
py -3 dday/tests/budget.py   exit 0 = inside the budget. Catches hidden instanced copies and duplicated models (the 29M-triangle bug)."""
import sys, functools, http.server, threading, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
COUNT = """() => { const d = __dday; let root = d.camera; while (root.parent) root = root.parent; let tris = 0, items = 0, inst = 0, hidden = 0;
  const vis = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  root.traverse((o) => { if (!(o.isMesh || o.isSprite || o.isPoints || o.isLine)) return; if (!vis(o)) { hidden++; return; } items++;
    const g = o.geometry; if (!g) return; const n = g.index ? g.index.count / 3 : (g.attributes.position ? g.attributes.position.count / 3 : 0);
    const c = o.isInstancedMesh ? o.count : 1; if (o.isInstancedMesh) inst += n * c; tris += n * c; });
  return {tris: Math.round(tris), items, instancedTris: Math.round(inst), hidden}; }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    ctx = b.new_context(viewport={'width': 915, 'height': 412}); ctx.add_init_script("localStorage['dday-18']='1'")
    pg = ctx.new_page(); pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?noclip&nocine&fixedres'); pg.wait_for_function('window.__dday', timeout=180000); pg.wait_for_timeout(1000)
    pg.evaluate('__dday.start()')
    pg.wait_for_function('__dday.battle.enemies.length >= 3', timeout=180000); pg.wait_for_timeout(1500)
    r = pg.evaluate(COUNT); print('scene budget:', r)
    b.close()
ok = r['tris'] < 520_000 and r['instancedTris'] < 5_000 and r['items'] < 150
print('ok  ' if ok else 'FAIL', 'triangles under 520k, instanced triangles under 5k, draw items under 150 (measured 446k, 96, 120; before the LODs and merges: 1.62M triangles, 332 items)')
sys.exit(0 if ok else 1)
