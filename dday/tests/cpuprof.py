"""Where the main thread's time goes in play: CDP sampling profiler, top self-time functions. py -3 dday/tests/cpuprof.py [touch]"""
import sys, functools, http.server, threading, pathlib, collections
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
touch = 'touch' in sys.argv
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    ctx = b.new_context(viewport={'width': 915, 'height': 412}, has_touch=touch, is_mobile=touch); ctx.add_init_script("localStorage['dday-18']='1'")
    pg = ctx.new_page(); pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?waves&noclip&nocine&fixedres'); pg.wait_for_function('window.__dday', timeout=240000); pg.wait_for_timeout(1500)
    pg.evaluate('__dday.start()'); pg.wait_for_timeout(8000)
    c = ctx.new_cdp_session(pg); c.send('Profiler.enable'); c.send('Profiler.setSamplingInterval', {'interval': 200}); c.send('Profiler.start'); pg.wait_for_timeout(6000)
    prof = c.send('Profiler.stop')['profile']; b.close()
nodes = {n['id']: n for n in prof['nodes']}; self_t = collections.Counter(); dt = prof['timeDeltas']; tot = sum(dt)
for sid, d in zip(prof['samples'], dt):
    cf = nodes[sid]['callFrame']; self_t[(cf['functionName'] or '(anon)', cf['url'].split('/')[-1], cf['lineNumber'])] += d
idle = sum(v for k, v in self_t.items() if k[0] in ('(idle)', '(program)', '(garbage collector)'))
print('total ms', round(tot / 1000), 'idle/program/gc ms', round(idle / 1000))
for (fn, f, ln), v in self_t.most_common(22): print(f'{v / 1000:8.0f} ms  {fn} {f}:{ln}')
