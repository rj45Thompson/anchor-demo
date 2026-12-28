# One fight with each foe: 4 frames about 60 ms apart at the hit, the fall, the get-up and the KO (hero strikes by __suds.press). Sheet per kind.   py -3 brawler/tests/fightlook.py <out> [local|url]
import io, sys, os, time, http.server, functools, socket, threading
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True); BASE = sys.argv[2] if len(sys.argv) > 2 else 'local'
if BASE == 'local':
    ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
    class Q(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
        def log_message(self, *a): pass
    with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
    threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start(); BASE = f'http://127.0.0.1:{PORT}/brawler/'
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); ctx = b.new_context(viewport={'width': 844, 'height': 390}, device_scale_factor=2); page = ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(BASE + '?autostart=story&intro=0&cloth=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    for kind in ('pigeon', 'baker', 'karate', 'presser'):
        page.evaluate("([kind]) => { const g = __suds.g, C = __suds.core, p = g.players[0]; g.fighters.filter((f) => f.team === 1).forEach((f) => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.fighters = [p]; p.hp = 1e9; p.x = 22; p.z = 2.2; p.face = 1; p.state = 'idle'; p.hold = null; const f = C.spawnForTest(g, kind, 23.3, 2.2); f.hp = f.max = C.KINDS[kind].hp * 40; f.think = 0.5; window.__ff = f; }", [kind])
        want = ['hurt', 'down', 'getup', 'ko']; got = {}; done = {}; t0 = time.time(); pending = None; shots = []
        while time.time() - t0 < 40 and len(done) < 4:
            s = page.evaluate("() => { const f = window.__ff, p = __suds.g.players[0], V = __suds.view, a = V.screen(f.x, 1.0, f.z); return [a.x, a.y, f.state, f.move, f.hp, Math.abs(f.x - p.x), f.face, p.x < f.x ? 1 : -1]; }")
            st = s[2]
            if st == 'ko' and 'ko' not in done and 'down' in done and 'getup' not in done: pass
            if pending is None and st in want and st not in done and (st != 'ko' or True): pending = [st, 0]
            if pending:
                im = Image.open(io.BytesIO(page.screenshot(type='jpeg', quality=85))); x, y = int(s[0] * 2), int(s[1] * 2); c = im.crop((max(0, x - 230), max(0, y - 250), x + 230, y + 150)).resize((520, 450)); ImageDraw.Draw(c).text((4, 4), f'{kind} {pending[0]} {s[2]} {s[3] or ""} face {s[6]} toward-hero {s[7]} d {s[5]:.1f}', fill=(255, 255, 0)); shots.append((pending[0], c)); pending[1] += 1
                if pending[1] >= 4: done[pending[0]] = True; pending = None; page.wait_for_timeout(250)
                else: page.wait_for_timeout(35)
                continue
            if st == 'ko' and 'ko' in done: break
            # hero: close in and strike
            if s[5] > 1.3: page.keyboard.down('KeyD'); page.wait_for_timeout(120); page.keyboard.up('KeyD')
            else: page.evaluate("() => __suds.press(['LP', 'MP', 'HP', 'LK', 'MK', 'HK'][Math.floor(Math.random() * 6)])"); page.wait_for_timeout(260)
            if ('getup' in done or time.time() - t0 > 22) and 'ko' not in done: page.evaluate("() => { window.__ff.hp = Math.min(window.__ff.hp, 3); }")
        order = {k: i for i, k in enumerate(want)}; shots.sort(key=lambda t: order[t[0]]); row = Image.new('RGB', (520 * 4, 450 * max(1, len(shots) // 4 + (1 if len(shots) % 4 else 0))))
        for i, (n, c) in enumerate(shots): row.paste(c, ((i % 4) * 520, (i // 4) * 450))
        row.save(os.path.join(OUT, f'{kind}.png')); print(kind, 'states seen', sorted(done), len(shots), 'frames', flush=True)
    print('errors', errs[:2]); b.close()
