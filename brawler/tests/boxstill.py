# The foes' approach: run, brake at about 2.2 m, boxing step with fists up. Frames at far / the change / near for each kind, with the foe's speed and the clip in the label; speeds logged.   py -3 brawler/tests/boxstill.py <out> [local|url]
import io, sys, os, time, http.server, functools, socket, threading, json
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
        page.evaluate("([kind]) => { const g = __suds.g, C = __suds.core, p = g.players[0]; g.fighters.filter((f) => f.team === 1).forEach((f) => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.fighters = [p]; p.hp = 1e9; p.x = 22; p.z = 2.2; p.face = 1; p.state = 'idle'; const f = C.spawnForTest(g, kind, 31, 2.2); f.hp = f.max = 1e9; f.think = 0.2; window.__ff = f; }", [kind])
        frames = []; log = []; picked = set()
        for _ in range(140):
            s = page.evaluate("() => { const f = window.__ff, p = __suds.g.players[0], V = __suds.view, a = V.screen(f.x, 1.0, f.z), pu = V.puppets.get(f.id); return [a.x, a.y, Math.abs(f.x - p.x), Math.hypot(f.vx, f.vz), f.state, pu ? pu.clip : null, f.boxing || false]; }")
            log.append((round(s[2], 2), round(s[3], 2), s[4], s[5]))
            for tag, lo, hi in (('3.0 m', 2.9, 3.1), ('2.3 m', 2.2, 2.4), ('1.6 m', 1.5, 1.7)):
                if tag not in picked and lo <= s[2] <= hi and s[4] == 'walk':
                    picked.add(tag); im = Image.open(io.BytesIO(page.screenshot(type='jpeg', quality=85))); x, y = int(s[0] * 2), int(s[1] * 2); c = im.crop((max(0, x - 200), max(0, y - 250), x + 200, y + 150)).resize((560, 560)); ImageDraw.Draw(c).text((4, 4), f'{kind} {tag} {s[2]:.1f} m  {s[3]:.1f} m/s  {s[5]}', fill=(255, 255, 0)); frames.append(c)
            if s[4] == 'attack' or s[2] < 1.3: break
            page.wait_for_timeout(35)
        row = Image.new('RGB', (560 * len(frames), 560)); [row.paste(c, (i * 560, 0)) for i, c in enumerate(frames)]; row.save(os.path.join(OUT, f'{kind}.png'))
        print(kind, 'speed by distance:', [x for i, x in enumerate(log) if i % 4 == 0][:30], flush=True)
    print('errors', errs[:2]); b.close()
