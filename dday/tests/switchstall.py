"""Does the game stall while the gunner changes guns and fires? Every frame gap is logged, for each game folder given, in turn, twice.
py -3 dday/tests/switchstall.py ROOT [ROOT ...]   (needs the graphics card alone)"""
import sys, functools, http.server, threading
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
LOG = """localStorage['dday-18'] = '1'; window.__gaps = []; { let last = performance.now(); const f = (n) => { if (n - last > 100) __gaps.push([Math.round(n), Math.round(n - last)]); __n = (window.__n || 0) + 1; last = n; requestAnimationFrame(f); }; requestAnimationFrame(f); }"""
def run(p, root):
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=root)); threading.Thread(target=srv.serve_forever, daemon=True).start()
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720}); pg.add_init_script(LOG)
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?noclip&nocine'); pg.wait_for_function('window.__dday', timeout=240000); pg.wait_for_timeout(800)
    pg.click('#go'); pg.wait_for_function('__dday.S.mode === "play"', timeout=30000); pg.wait_for_timeout(1000)
    pg.evaluate('__gaps.length = 0; __n = 0; __t0 = performance.now()'); worst = 0; late = 0
    for i in range(12):
        k = (1, 2, 3)[i % 3]; st = ('ball', 'top', 'tail')[k - 1]
        t = pg.evaluate('performance.now()'); pg.keyboard.press(f'Digit{k}')
        try: pg.wait_for_function(f'__dday.S.station === "{st}" && !(__dday.S.moving > 0)', timeout=20000)
        except Exception: pass
        d = pg.evaluate('performance.now()') - t; worst = max(worst, d); late += d > 1300
        pg.keyboard.down('Space'); pg.wait_for_timeout(900); pg.keyboard.up('Space'); pg.evaluate('__dday.battle.damage = 0')
    r = pg.evaluate('({n: __n, s: (performance.now() - __t0) / 1000, gaps: __gaps})')
    print(f"{root}: {r['n'] / r['s']:.0f} fps, slowest gun change {worst:.0f} ms, {late} of 12 over 1300 ms, stalls over 100 ms: {[g[1] for g in r['gaps']]}", flush=True)
    b.close(); srv.shutdown()
with sync_playwright() as p:
    for _ in range(2):
        for root in sys.argv[1:]: run(p, root)
