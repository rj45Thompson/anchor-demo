# A moving thing in Suds & Thunder as a film strip: frames at set moments, side by side in one picture. For judging animation and ragdolls.
#   py -3 brawler/tests/strip.py <out.png> "<js run at time 0; g, C, p are game, core, player 1>" "<ms,ms,ms,...>"
# The game clock is driven by hand (requestAnimationFrame is replaced), so every frame is the exact moment asked for.
import http.server, functools, io, os, socket, sys, threading
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT, JS, AT = sys.argv[1], sys.argv[2], [int(x) for x in sys.argv[3].split(',')]
class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as s:
    s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]
if PORT == 8799: raise SystemExit('got port 8799, run again')
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
CLOCK = '''() => { let cb = [], t = performance.now();
  window.requestAnimationFrame = (f) => (cb.push(f), 1);
  window.__tick = (ms) => { for (let left = ms; left > 0; left -= 16.667) { t += Math.min(16.667, left); const run = cb; cb = []; run.forEach((f) => f(t)); } }; }'''
W, H, COLS = 520, 340, 4
sheet = Image.new('RGB', (W * COLS, H * ((len(AT) + COLS - 1) // COLS)), 'white')
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    pg = b.new_page(viewport={'width': 1040, 'height': 680})
    pg.goto(f'http://127.0.0.1:{PORT}/brawler/')
    pg.wait_for_function('window.__suds && !document.body.classList.contains("booting")', timeout=30000)
    pg.click('#start'); pg.click('#mstory'); pg.click('#p1'); pg.click('[data-pick=mags]'); pg.wait_for_timeout(300); pg.evaluate("() => document.querySelector('#skip')?.click()"); pg.wait_for_timeout(400)
    pg.evaluate(CLOCK); pg.wait_for_timeout(300)
    pg.evaluate('() => __tick(100)')
    pg.evaluate('''() => { const g = __suds.g, C = __suds.core, p = g.players[0];
      C.enterArea(g, 'market', 24); g.objects = []; g.spawnT = 1e9; g.spawned = 0; p.x = 23; p.z = 2.4; p.inv = 0; p.face = 1;
      window.__foe = (kind, x, z) => { const t = C.newGame({area: 'yards'}); t.spawnT = 0; t.players[0].x = 30;
        for (let i = 0; i < 600 && !t.fighters.some(f => f.team === 1); i++) C.step(t, 1 / 60, [{}]);
        const f = t.fighters.find(f => f.team === 1);
        Object.assign(f, {id: g.nextId++, kind, hp: 9999, x, z, y: 0, vx: 0, vz: 0, vy: 0, state: 'idle', frozen: true, face: -1, inv: 0, limbs: {armR: 999, armL: 999, legR: 999, legL: 999}});
        g.fighters.push(f); return f; };
      window.__key = (code) => { dispatchEvent(new KeyboardEvent('keydown', {code})); __tick(50); dispatchEvent(new KeyboardEvent('keyup', {code})); }; }''')
    pg.evaluate('() => __tick(2600)')
    pg.evaluate("() => { document.querySelector('#banner').classList.remove('on'); }")
    pg.evaluate('() => { const g = __suds.g, C = __suds.core, p = g.players[0]; ' + JS + ' }')
    t = 0
    for i, at in enumerate(AT):
        if at > t: pg.evaluate(f'() => __tick({at - t})')
        t = max(t, at)
        pg.wait_for_timeout(60)
        im = Image.open(io.BytesIO(pg.screenshot())).resize((W, H))
        sheet.paste(im, ((i % COLS) * W, (i // COLS) * H))
    b.close()
srv.shutdown()
sheet.save(OUT)
print('saved', OUT)
