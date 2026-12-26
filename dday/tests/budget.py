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
    pg = ctx.new_page(); pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?waves&noclip&nocine&fixedres'); pg.wait_for_function('window.__dday', timeout=180000); pg.wait_for_timeout(1000)
    pg.evaluate('__dday.start()')
    pg.wait_for_function('__dday.battle.enemies.length >= 3', timeout=180000); pg.wait_for_timeout(1500)
    r = pg.evaluate(COUNT); print('scene budget (first wave):', r)
    # the heaviest wave: fourteen fighters at mixed ranges (the late waves of a long fight)
    pg.evaluate('''() => { const b = __dday.battle; b.wave = 99; b.enemies.length = 0; for (let i = 0; i < 14; i++) { const r = 180 + i * 90, az = (i - 7) * 0.11, el = 0.05 + (i % 4) * 0.08;
      b.enemies.push({id: 700 + i, kind: i % 2 ? 'fw190' : 'bf109', hp: 99, p: [Math.sin(az) * r, Math.sin(el) * r, -Math.cos(az) * r], v: [0, 0, 0.001], state: 'run', passes: 9, aim: [0, 0, 0], t: 0, firing: false, ph: i}); } }''')
    pg.wait_for_timeout(2500)
    h = pg.evaluate(COUNT); print('scene budget (14 fighters):', h)
    b.close()
ok = r['tris'] < 250_000 and r['instancedTris'] < 5_000 and r['items'] < 120
ok = ok and h['tris'] < 600_000 and h['items'] <= 150
print('ok  ' if ok else 'FAIL', 'heaviest wave (14 fighters) under 600k triangles and 150 items:', h['tris'], h['items'], '|', 'first wave under 250k triangles, 5k instanced, 120 items (measured 193k, 96, 95; at the start of the work 1.62M and 332)')
sys.exit(0 if ok else 1)
