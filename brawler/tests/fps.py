# How fast Suds & Thunder draws a full street: two players, three bakers trading blows, loose voxels flying. PC as it is, the phone with the CPU slowed 4 times.
#   py -3 brawler/tests/fps.py
import http.server, functools, os, socket, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as s:
    s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]
if PORT == 8799: raise SystemExit('got port 8799, run again')
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
SETUP = '''() => { const g = __suds.g, C = __suds.core;
  C.enterArea(g, 'market', 25); g.spawned = 9; g.spawnT = 0;
  window.__keep = setInterval(() => { for (const f of g.fighters) { f.hp = Math.max(f.hp, 40); for (const k in f.limbs) f.limbs[k] = Math.max(f.limbs[k], 10); }
    g.players.forEach((p) => { p.inv = 0; }); g.progress.market = 0; }, 100);
  let n = 0; window.__punch = setInterval(() => { const c = ['KeyJ', 'KeyK'][n++ % 2]; dispatchEvent(new KeyboardEvent('keydown', {code: c})); setTimeout(() => dispatchEvent(new KeyboardEvent('keyup', {code: c})), 80); }, 450);
}'''
MEASURE = '''() => new Promise((done) => { const t = []; let last = performance.now();
  const f = (now) => { t.push(now - last); last = now; if (t.length < 480 && t.reduce((a, b) => a + b, 0) < 9000) requestAnimationFrame(f);
    else { t.sort((a, b) => a - b); done({fps: Math.round(1000 / (t.reduce((a, b) => a + b, 0) / t.length)), median: +t[t.length >> 1].toFixed(1), p95: +t[Math.floor(t.length * 0.95)].toFixed(1),
      fighters: __suds.g.fighters.length, loose: document.title && 0}); } };
  requestAnimationFrame(f); })'''
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    for name, opts, slow in [('pc 1280x720', dict(viewport={'width': 1280, 'height': 720}), 1),
                             ('phone 915x412, cpu x4', dict(viewport={'width': 915, 'height': 412}, is_mobile=True, has_touch=True, device_scale_factor=2), 4)]:
        c = b.new_context(**opts); pg = c.new_page()
        pg.goto(f'http://127.0.0.1:{PORT}/brawler/')
        pg.wait_for_function('window.__suds && !document.body.classList.contains("booting")', timeout=30000)
        press = pg.click if slow == 1 else pg.tap
        press('#start'); press('#mstory'); press('#p2'); press('[data-pick=mags]'); press('[data-pick=dez]'); pg.wait_for_timeout(300); pg.evaluate("() => document.querySelector('#skip')?.click()")
        pg.wait_for_timeout(500)
        pg.evaluate(SETUP)
        pg.wait_for_timeout(9000)
        if slow > 1: c.new_cdp_session(pg).send('Emulation.setCPUThrottlingRate', {'rate': slow})
        r = pg.evaluate(MEASURE)
        print(f"{name}: {r['fps']} fps, median frame {r['median']} ms, 95th {r['p95']} ms, {r['fighters']} fighters", flush=True)
        c.close()
    b.close()
srv.shutdown()
