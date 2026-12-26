"""Draw items in the first-wave scene, by owner: py -3 dday/tests/items.py [touch]"""
import sys, functools, http.server, threading, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
JS = """() => { const d = __dday; let root = d.camera; while (root.parent) root = root.parent;
  const owner = (o) => { const chain = []; for (let p = o; p && p !== root; p = p.parent) chain.push(p); const top = chain[chain.length - 1]; 
    if (d.friends.some(f => f.g === top)) return 'friend ship'; if (d.fighters.some(f => f.g === top)) return 'escort'; if (top === d.camera || chain.includes(d.camera)) return 'on camera (mount, sight)'; return 'other: ' + (top.name || top.type) + (top.children ? ' (' + top.children.length + ' kids)' : ''); };
  const vis = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  const rows = {}; let total = 0, mats = new Set();
  root.traverse((o) => { if (!(o.isMesh || o.isSprite || o.isPoints || o.isLine) || !vis(o)) return; total++; if (o.material) mats.add(o.material.uuid); const k = owner(o); const r = rows[k] || (rows[k] = {items: 0, mats: new Set(), moving: 0}); r.items++; r.mats.add(o.material && o.material.uuid); if (o.matrixAutoUpdate) r.moving++; });
  return {total, materials: mats.size, rows: Object.entries(rows).map(([k, v]) => [k, v.items, v.mats.size, v.moving]).sort((a, b) => b[1] - a[1])}; }"""
touch = 'touch' in sys.argv
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    ctx = b.new_context(viewport={'width': 915, 'height': 412}, has_touch=touch, is_mobile=touch); ctx.add_init_script("localStorage['dday-18']='1'")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: print('PAGEERR', str(e)[:300])); pg.on('console', lambda m: print('CONSOLE', m.text[:200]) if m.type == 'error' else None); pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?waves&noclip&nocine&fixedres'); pg.wait_for_function('window.__dday', timeout=240000); pg.wait_for_timeout(1500)
    pg.evaluate('__dday.start()'); pg.wait_for_function('__dday.battle.enemies.length >= 3', timeout=240000); pg.wait_for_timeout(1500)
    r = pg.evaluate(JS); print('visible items', r['total'], 'materials', r['materials'])
    for row in r['rows']: print('  %-48s items %3d  materials %2d  autoUpdate %3d' % tuple(row))
    b.close()
