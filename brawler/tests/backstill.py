# After a foe's blow he backs off: frames 0.2, 0.5 and 0.9 s after the hit for the four kinds: he must keep facing Suds with his guard up while within 3 m.   py -3 brawler/tests/backstill.py <out> [local|url]
import io, sys, os, http.server, functools, socket, threading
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
        page.evaluate("([kind]) => { const g = __suds.g, C = __suds.core, p = g.players[0]; g.fighters.filter((f) => f.team === 1).forEach((f) => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.fighters = [p]; p.hp = 1e9; p.inv = 1e9; p.x = 22; p.z = 2.2; p.face = 1; p.state = 'idle'; const f = C.spawnForTest(g, kind, 24.6, 2.2); f.hp = f.max = 1e9; f.think = 0.1; window.__ff = f; window.__hit = null; }", [kind])
        frames = []; hit = None; t0 = None
        for _ in range(400):
            s = page.evaluate("() => { const f = window.__ff, p = __suds.g.players[0], V = __suds.view, a = V.screen(f.x, 1.0, f.z), pu = V.puppets.get(f.id), yaw = pu ? pu.root.rotation.y : 0; return [a.x, a.y, f.state, f.move, f.vx, f.face, Math.abs(f.x - p.x), pu ? pu.clip : null, f.t, yaw]; }")
            now = page.evaluate("() => performance.now()")
            if hit is None and s[2] == 'attack' and s[8] > 0.35: hit = now
            if hit is not None:
                dt = (now - hit) / 1000
                for tag, lo in (('0.2 s', 0.2), ('0.5 s', 0.5), ('0.9 s', 0.9)):
                    if tag not in [f[0] for f in frames] and dt >= lo:
                        im = Image.open(io.BytesIO(page.screenshot(type='jpeg', quality=85))); x, y = int(s[0] * 2), int(s[1] * 2); c = im.crop((max(0, x - 200), max(0, y - 250), x + 200, y + 150)).resize((560, 560)); ImageDraw.Draw(c).text((4, 4), f'{kind} +{tag} {s[2]} {s[3] or ""} d {s[6]:.1f} m vx {s[4]:.1f} face {s[5]} clip {s[7]}', fill=(255, 255, 0)); frames.append((tag, c))
                if dt > 1.0: break
            page.wait_for_timeout(30)
        row = Image.new('RGB', (560 * max(1, len(frames)), 560)); [row.paste(c, (i * 560, 0)) for i, (t, c) in enumerate(frames)]; row.save(os.path.join(OUT, f'{kind}.png')); print(kind, len(frames), 'frames', flush=True)
    print('errors', errs[:2]); b.close()
