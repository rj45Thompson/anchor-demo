"""What D-Day downloads before the page is playable, in MB and seconds (cold cache, 915x412 touch, nothing throttled).
py -3 dday/tests/loadlist.py"""
import functools, http.server, threading, pathlib, time, collections
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
rows = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    ctx = b.new_context(viewport={'width': 915, 'height': 412}, has_touch=True, is_mobile=True); ctx.add_init_script("localStorage['dday-18']='1'")
    pg = ctx.new_page(); t0 = time.time()
    def done(r):
        try: n = int(r.headers.get('content-length') or 0) or len(r.body())
        except Exception: n = 0
        rows.append((time.time() - t0, r.url.split('/dday/')[-1].split('?')[0], n))
    pg.on('response', done)
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?waves&noclip'); pg.wait_for_function('window.__dday', timeout=240000); ready = time.time() - t0
    pg.wait_for_timeout(3000); warm = pg.evaluate('window.__warmMs'); b.close()
kind = lambda u: 'models' if u.endswith('.glb') else 'video' if u.endswith('.mp4') else 'audio' if u.endswith(('.mp3', '.ogg')) else 'images' if u.endswith(('.png', '.jpg', '.webp')) else 'code' if u.endswith(('.js', '.html', '.css')) else 'other'
tot = collections.Counter(); first = {}
for t, u, n in rows: tot[kind(u)] += n; first[kind(u)] = max(first.get(kind(u), 0), t)
print(f'page playable (window.__dday) after {ready:.1f} s; warm-up inside that {warm / 1000:.1f} s; {sum(tot.values()) / 1e6:.1f} MB over {len(rows)} files')
for k, v in tot.most_common(): print(f'  {k:7s} {v / 1e6:6.2f} MB   last one finished at {first[k]:5.1f} s')
print('largest files:'); [print(f'  {n / 1e6:5.2f} MB  at {t:5.1f} s  {u}') for t, u, n in sorted(rows, key=lambda r: -r[2])[:12]]
