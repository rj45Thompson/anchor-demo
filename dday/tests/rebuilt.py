"""What does the renderer build after START that the warm-up should have built already, and why? Every render object is recorded from the start of loading: object, material, camera, lights, cache keys.
py -3 dday/tests/rebuilt.py   (second visit: straight into the flyover)"""
import sys, functools, http.server, threading, pathlib, collections
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
HOOK = """localStorage['dday-18'] = '1'; localStorage['dday-seen-reel'] = '1'; localStorage['dday-seen-load'] = '1'; window.__log = []; let R;
Object.defineProperty(window, '__renderer', {get: () => R, set(r) { R = r; const o = r._objects, f = o.createRenderObject;
  o.createRenderObject = function (n, g, rr, obj, mat, scene, cam, lights, ctx, clip, pass) { const x = f.apply(this, arguments), L = lights.getLights();
    __log.push({s: +(performance.now() / 1000).toFixed(2), o: obj.id, m: mat.id, name: obj.name || obj.parent?.name || '', type: obj.type + '/' + mat.type, cam: cam.id, ctx: ctx.id, pass: pass || '', ln: lights.id, lights: L.map(l => l.id).join(','), lk: lights.getCacheKey(true), env: n.getEnvironmentNode(scene)?.getCacheKey() || 0, fog: n.getFogNode(scene)?.getCacheKey() || 0, mk: x.getMaterialCacheKey(), ver: mat.version, sk: !!obj.isSkinnedMesh}); return x; }; }});"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    c = b.new_context(viewport={'width': 915, 'height': 412}, has_touch=True, is_mobile=True); c.add_init_script(HOOK); g = c.new_page(); g.on('pageerror', lambda e: print('ERR', e))
    g.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/'); g.wait_for_function('window.__dday', timeout=240000); g.wait_for_timeout(2500)
    t0 = g.evaluate('performance.now() / 1000'); g.evaluate("document.querySelector('#go').click()"); g.wait_for_timeout(11000); log = g.evaluate('__log'); cams = g.evaluate('({gunner: __dday.camera.id, film: __dday.cine.camera.id})'); info = g.evaluate('({warmMs: window.__warmMs, worst: window.__warmWorst, ready: performance.now()})'); b.close(); print(info)
warm = [x for x in log if x['s'] < t0]; late = [x for x in log if x['s'] >= t0]; print('START at', round(t0, 1), 'cameras', cams, '| built while loading', len(warm), collections.Counter(x['cam'] for x in warm), '| after', len(late))
print('light sets while loading', collections.Counter((x['cam'], x['lights'], x['ln']) for x in warm).most_common(8)); print('light sets after', collections.Counter((x['cam'], x['lights'], x['ln']) for x in late).most_common(8))
why = collections.Counter(); ex = {}
for x in late:
    same = [w for w in warm if w['o'] == x['o'] and w['m'] == x['m'] and w['cam'] == x['cam']]
    if not same: k = 'never built in the warm-up with this camera' + (' (other camera only)' if any(w['o'] == x['o'] and w['m'] == x['m'] for w in warm) else ' (object known, other material)' if any(w['o'] == x['o'] for w in warm) else ' (material known, other object)' if any(w['m'] == x['m'] for w in warm) else ' at all')
    else: w = same[-1]; k = 'built before, different: ' + ', '.join(f for f in ('ctx', 'ln', 'lights', 'lk', 'env', 'fog', 'mk', 'ver', 'pass') if w[f] != x[f])
    why[(x['cam'], k)] += 1; ex.setdefault((x['cam'], k), []).append(f"{x['s'] - t0:.1f}s {x['type']} {x['name']}")
for k, n in why.most_common(14): print(n, k, ex[k][:5])
