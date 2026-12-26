"""Which overlay costs style/layout time every frame: Chrome's layout and style counters per frame, with one overlay hidden at a time.
py -3 dday/tests/layout.py [touch]"""
import sys, functools, http.server, threading, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
touch = 'touch' in sys.argv
HIDE = ['', '#calls', '#chatter', '.bandit', '#gauges', '.arrow', '#stations', '#goal', '#hurt,#blast,#dread', '#touch', '#officer', '#sight', '#hud']
def metrics(c):
    return {m['name']: m['value'] for m in c.send('Performance.getMetrics')['metrics']}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    ctx = b.new_context(viewport={'width': 915, 'height': 412}, has_touch=touch, is_mobile=touch); ctx.add_init_script("localStorage['dday-18']='1'")
    pg = ctx.new_page(); pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?waves&noclip&nocine&fixedres'); pg.wait_for_function('window.__dday', timeout=240000); pg.wait_for_timeout(1500)
    pg.evaluate('__dday.start()'); pg.wait_for_function('__dday.battle.enemies.length >= 3', timeout=240000); pg.wait_for_timeout(3000)
    c = ctx.new_cdp_session(pg); c.send('Performance.enable')
    for sel in HIDE:
        pg.evaluate("(s) => { let st = document.getElementById('__h'); if (!st) { st = document.createElement('style'); st.id = '__h'; document.head.append(st); } st.textContent = s ? s + ' { display: none !important; }' : ''; }", sel)
        pg.wait_for_timeout(400)
        a = metrics(c); f0 = pg.evaluate('__dday.prof.frames'); pg.wait_for_timeout(3000); z = metrics(c); f1 = pg.evaluate('__dday.prof.frames')
        fr = max(1, f1 - f0); d = lambda k: (z[k] - a[k]) / fr
        print(f'hide {sel or "(nothing)":22s} layouts/frame {d("LayoutCount"):5.2f}  styles/frame {d("RecalcStyleCount"):6.2f}  layout ms/frame {d("LayoutDuration") * 1000:5.2f}  style ms/frame {d("RecalcStyleDuration") * 1000:5.2f}  script ms/frame {d("ScriptDuration") * 1000:5.2f}  frames {fr}', flush=True)
    b.close()
