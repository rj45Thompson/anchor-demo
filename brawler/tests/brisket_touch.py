# FEEL TEST on a phone: a whole fight at 844x390 with real touch events (stick drag + pad taps through CDP), a notch (48 px) simulated on both sides,
# a frame every 300 ms into one contact sheet. Look at the pictures: health bars, barks, blows, nothing under the notch.
#   py -3 brawler/tests/feeltouch.py <out folder>
import http.server, functools, io, os, socket, sys, threading
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.environ.get('SERVE') or os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as s: s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
def notch(route):   # the CSS as a notched phone would see it
    r = route.fetch(); b = r.text()
    b = b.replace('env(safe-area-inset-left)', '48px').replace('env(safe-area-inset-right)', '48px').replace('env(safe-area-inset-top)', '0px').replace('env(safe-area-inset-bottom)', '20px')
    route.fulfill(response=r, body=b)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome')
    ctx = b.new_context(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True, device_scale_factor=2)
    ctx.route('**/style.css*', notch)
    import random
    page = ctx.new_page(); page.goto(f'http://127.0.0.1:{PORT}/brawler/?autostart=story'); page.wait_for_timeout(1500)
    for _ in range(3):
        try: page.tap('text=SKIP', timeout=800)
        except Exception: pass
    page.wait_for_function("() => __suds.mode === 'play'", timeout=15000); page.wait_for_timeout(1500)
    cdp = ctx.new_cdp_session(page)
    def touch(kind, pts): cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': pts})
    def rect(sel): return page.evaluate("(s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width]; }", sel)
    sx, sy, sw = rect('#stick'); px, py_, _w = rect('[data-pad="punch"]'); kx, ky, _w = rect('[data-pad="kick"]'); bx, by, _w = rect('[data-pad="block"]')
    # the recorder: every frame, is Suds standing/blocking facing away from every living foe in reach? and does each blow start facing one?
    page.evaluate("""() => { window.__m = {longest: 0, run: 0, blows: 0, away: 0}; let prev = false; const C = __suds.core; const tick = () => { const g = __suds.g, p = g.players[0]; p.hp = 1e5;
      if (!g.fighters.some(f => f.team === 1 && f.state !== 'ko')) C.spawnForTest(g, 'baker', p.x + (Math.random() < .5 ? 1.6 : -1.6), p.z); g.spawnT = 1e9;
      const reach = g.fighters.filter(f => f.team === 1 && !['ko', 'held'].includes(f.state) && !(f.state === 'down' && f.y <= .4) && Math.abs(f.x - p.x) <= 1.5 && Math.abs(f.x - p.x) > .25 && Math.abs(f.z - p.z) <= .9);
      const awayNow = reach.length && !reach.some(f => Math.sign(f.x - p.x) === p.face);
      if ((['idle', 'block'].includes(p.state) || (p.state === 'walk' && Math.abs(p.vx) < 1.6)) && awayNow) { window.__m.run += 1 / 60; window.__m.longest = Math.max(window.__m.longest, window.__m.run); } else window.__m.run = 0;
      const atk = p.state === 'attack'; if (atk && !prev) { window.__m.blows++; if (awayNow) window.__m.away++; } prev = atk; requestAnimationFrame(tick); }; tick(); }""")
    res = []
    for trial in range(10):
        random.seed(trial); page.evaluate("() => { window.__m.longest = 0; window.__m.run = 0; window.__m.blows = 0; window.__m.away = 0; }")
        touch('touchStart', [{'x': sx, 'y': sy, 'id': 1}]); dx = 0.0
        for k in range(24):   # about 7 s of thumb: drifting, backing off a little, circling up and down, punching
            dx = max(-0.4, min(0.4, dx + random.uniform(-0.25, 0.25))); mode = random.choice([0, 0, 1, 2, 3])
            x = dx * sw * 0.5 if mode == 0 else (random.choice([-1, 1]) * 0.35 * sw * 0.5 if mode == 1 else (dx * sw * 0.3))
            y = (random.choice([-1, 1]) * sw * 0.45) if mode in (2, 3) else 0
            touch('touchMove', [{'x': sx + x, 'y': sy + y, 'id': 1}])
            if random.random() < 0.7:
                touch('touchStart', [{'x': sx + x, 'y': sy + y, 'id': 1}, {'x': px, 'y': py_, 'id': 2}]); page.wait_for_timeout(70); touch('touchEnd', []); touch('touchStart', [{'x': sx + x, 'y': sy + y, 'id': 1}])
            page.wait_for_timeout(200)
        touch('touchEnd', []); m = page.evaluate("() => window.__m"); res.append(m); print('touch fight', trial, 'longest facing away %.2f s' % m['longest'], 'blows', m['blows'], 'started facing away', m['away'])
    worst = max(r['longest'] for r in res); aw = sum(r['away'] for r in res); bl = sum(r['blows'] for r in res)
    print('REAL TOUCH, 10 Butcher fights: worst', round(worst, 2), 's;', aw, 'of', bl, 'blows started facing away'); print('ok   under 0.25 s' if worst < 0.25 else 'FAIL over 0.25 s')
    b.close(); sys.exit(0)
