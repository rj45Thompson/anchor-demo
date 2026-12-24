"""Where the first-visit intro stalls (2.8 s and 1.4 s frames) go: CDP sampling profiler + tracing categories over the tap -> intro window, real-player flow.
py -3 dday/tests/introprof.py [second]   second: the second visit, straight into the flyover; also lists what the renderer had to build"""
import sys, functools, http.server, threading, pathlib, collections, json
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    ctx = b.new_context(viewport={'width': 915, 'height': 412}, has_touch=True, is_mobile=True); ctx.add_init_script("localStorage['dday-18']='1'" + ("; localStorage['dday-seen-reel']='1'; localStorage['dday-seen-load']='1'" if 'second' in sys.argv else ''))
    pg = ctx.new_page(); pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/'); pg.wait_for_function('window.__dday', timeout=240000); pg.wait_for_timeout(1500)
    try: pg.wait_for_selector('#smoke .btn:not([hidden])', timeout=20000); pg.click('#smoke .btn')
    except Exception: pass
    pg.wait_for_timeout(800)
    pg.evaluate('''() => { const o = __dday.renderer._objects; window.__built = {}; if (!o) return; const f = o.createRenderObject; o.createRenderObject = function (n, g, r, obj, mat, scene, cam, lights, ctx, clip, pass) {
      const k = [(performance.now() / 1000).toFixed(1) + ' s', obj.type, mat.type, 'cam ' + cam.id, 'lights ' + (lights?.getLights?.().length ?? lights?._lights?.length), 'target ' + (ctx?.id), pass || ''].join(' | '); __built[k] = (__built[k] || 0) + 1; return f.apply(this, arguments); }; }''')
    c = ctx.new_cdp_session(pg); c.send('Profiler.enable'); c.send('Profiler.setSamplingInterval', {'interval': 500}); c.send('Profiler.start')
    pg.evaluate('document.querySelector("#go").click()'); pg.wait_for_timeout(3000); pg.touchscreen.tap(450, 200); pg.wait_for_timeout(5500)
    prof = c.send('Profiler.stop')['profile']; built = pg.evaluate('__built'); b.close()
print('render objects built after START'); [print(f'{v:5d}  {k}') for k, v in sorted(built.items(), key=lambda x: -x[1])[:30]]
nodes = {n['id']: n for n in prof['nodes']}; self_t = collections.Counter(); total = collections.Counter(); dt = prof['timeDeltas']
parent = {}
for n in prof['nodes']:
    for ch in n.get('children', []): parent[ch] = n['id']
for sid, d in zip(prof['samples'], dt):
    cf = nodes[sid]['callFrame']; self_t[(cf['functionName'] or '(anon)', cf['url'].split('/')[-1], cf['lineNumber'])] += d
    seen = set(); k = sid
    while k is not None:
        cf2 = nodes[k]['callFrame']; key = (cf2['functionName'] or '(anon)', cf2['url'].split('/')[-1], cf2['lineNumber'])
        if key not in seen: total[key] += d; seen.add(key)
        k = parent.get(k)
print('self time'); [print(f'{v / 1000:8.0f} ms  {fn} {f}:{ln}') for (fn, f, ln), v in self_t.most_common(14)]
print('inclusive (app code only)'); [print(f'{v / 1000:8.0f} ms  {fn} {f}:{ln}') for (fn, f, ln), v in total.most_common(60) if f.endswith('.js') and 'three' not in f][:14]
