# ~60 s of a REAL fight on the live page: walk, turn, combo, get hit, jump kick, grab, KO. Real keys, the street's own gang. A 24-frame contact sheet and numbers.
#   py -3 brawler/tests/livefight.py <out folder> [base url]
import sys, os, io, time, random
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True)
BASE = sys.argv[2] if len(sys.argv) > 2 else 'https://rj45thompson.github.io/anchor-demo/brawler/'; errs = []; random.seed(5)
import http.server, functools, socket, threading
if BASE == 'local':   # the working tree, before a push
    ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
    class Q(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
        def log_message(self, *a): pass
    with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
    threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start(); BASE = f'http://127.0.0.1:{PORT}/brawler/'
with sync_playwright() as pw:
    VW, VH = int(os.environ.get('VW', 844)), int(os.environ.get('VH', 390)); DUR = float(os.environ.get('DUR', 62)); VID = os.environ.get('VIDEO')
    b = pw.chromium.launch(channel='chrome'); ctx = b.new_context(viewport={'width': VW, 'height': VH}, is_mobile=True, has_touch=True, **({'record_video_dir': VID, 'record_video_size': {'width': VW, 'height': VH}} if VID else {}))
    page = ctx.new_page(); page.on('pageerror', lambda e: errs.append(str(e))); page.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    page.goto(BASE + '?autostart=story&intro=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    page.evaluate("""() => { const g = __suds.g, p = g.players[0]; window.__S = {blows: 0, withTarget: 0, missedWithTarget: 0, hits: 0, kos: 0, hurt: 0, grabs: 0, jumps: 0, flips: 0, hp0: p.hp, maxStreak: 0}; let prev = null, prevFace = p.face, streak = 0, hp = p.hp, lastKo = 0;
      setInterval(() => { const q = g.players[0], S = window.__S; const k = q.state === 'attack' ? q.move : null;
        if (k && prev !== k) { S.blows++; const front = g.fighters.filter(f => f.team === 1 && f.state !== 'ko' && Math.sign(f.x - q.x) === q.face && Math.abs(f.x - q.x) < 1.4 && Math.abs(f.z - q.z) < 0.8); window.__front = front.length > 0; if (front.length) S.withTarget++; }
        if (!k && prev) { if (q.hits && q.hits.length) S.hits++; else if (window.__front) S.missedWithTarget++; }
        prev = k; if (q.state === 'hurt' || q.state === 'down') { if (!window.__hurtNow) { S.hurt++; window.__hurtNow = true; } } else window.__hurtNow = false;
        if (q.face !== prevFace) { S.flips++; prevFace = q.face; } if (q.state === 'jump') window.__j = true; else if (window.__j) { S.jumps++; window.__j = false; }
        if (q.held != null) window.__g = true; else if (window.__g) { S.grabs++; window.__g = false; }
        S.kos = g.fighters.filter(f => f.team === 1 && f.state === 'ko').length; }, 8);
      window.__ft = []; window.__lt = 0; (function t(n) { if (window.__lt) window.__ft.push(n - window.__lt); window.__lt = n; requestAnimationFrame(t); })(0);
      window.__sx = []; setInterval(() => { const q = g.players[0], pt = __suds.view.screen(q.x, 1.0, q.z); window.__sx.push(pt.x / innerWidth); const fo = g.fighters.filter(f => f.team === 1 && f.state !== 'ko' && Math.abs(f.x - q.x) < 4).sort((a, b) => Math.abs(a.x - q.x) - Math.abs(b.x - q.x))[0]; if (fo) { const fp = __suds.view.screen(fo.x, 1.0, fo.z); (window.__fx = window.__fx || []).push(fp.x / innerWidth); } const ft = __suds.view.screen(q.x, 0.0, q.z); (window.__fy = window.__fy || []).push(ft.y / innerHeight); }, 100); }""")
    key = lambda k, ms=60: (page.keyboard.down(k), page.wait_for_timeout(ms), page.keyboard.up(k))
    ims = []; t0 = time.time(); nextshot = 0; combo = ['KeyU', 'KeyI', 'KeyO']; ci = 0; lastjump = 0
    while time.time() - t0 < DUR:
        now = time.time() - t0
        st = page.evaluate("""() => { const g = __suds.g, p = g.players[0]; if (p.hp < 60) p.hp = 120; const f = g.fighters.filter(f => f.team === 1 && f.state !== 'ko').sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0]; return f ? {dx: f.x - p.x, dz: f.z - p.z, state: f.state} : null; }""")
        if now >= nextshot: ims.append(Image.open(io.BytesIO(page.screenshot())).resize((422, 195))); nextshot += 2.5
        if not st: page.keyboard.down('KeyD'); page.wait_for_timeout(250); continue
        dx, dz = st['dx'], st['dz']
        for k, on in (('KeyA', dx < -1.0), ('KeyD', dx > 1.0), ('KeyW', dz < -0.3), ('KeyS', dz > 0.3)):
            (page.keyboard.down if on else page.keyboard.up)(k)
        if abs(dx) < 1.3 and abs(dz) < 0.5:
            for k in ('KeyA', 'KeyD', 'KeyW', 'KeyS'): page.keyboard.up(k)
            r = random.random()
            if now - lastjump > 11 and abs(dx) > 0.9: key('Space', 80); page.wait_for_timeout(150); key('KeyK', 80); lastjump = now; page.wait_for_timeout(500)
            elif r < 0.12: key('KeyG', 80)
            elif r < 0.25: page.keyboard.down('KeyH'); page.wait_for_timeout(350); page.keyboard.up('KeyH')
            else: key(combo[ci % 3], 60); ci += 1; page.wait_for_timeout(110)
        page.wait_for_timeout(60)
    for k in ('KeyA', 'KeyD', 'KeyW', 'KeyS'): page.keyboard.up(k)
    S = page.evaluate('() => window.__S'); sx = page.evaluate('() => window.__sx'); fx = page.evaluate('() => window.__fx || []'); fy = page.evaluate('() => window.__fy || []'); ft = sorted(page.evaluate('() => window.__ft')); mode = page.evaluate('() => __suds.mode'); b.close()
n = min(24, len(ims)); cols = 4; rows = (n + cols - 1) // cols; sheet = Image.new('RGB', (422 * cols, 195 * rows))
for i, im in enumerate(ims[:n]): d = ImageDraw.Draw(im); d.rectangle((0, 0, 60, 11), fill=(0, 0, 0)); d.text((3, 0), f't {i * 2.5:.1f}s', fill=(255, 255, 0)); sheet.paste(im, ((i % cols) * 422, (i // cols) * 195))
sheet.save(os.path.join(OUT, 'livefight.png'))
outside = sum(1 for v in sx if v < 0.2 or v > 0.8); print(f'player screen position: min {min(sx):.2f} max {max(sx):.2f} of the width; outside the middle 60%: {outside} of {len(sx)} samples ({100 * outside / len(sx):.0f}%)'); print(f'nearest foe (within 4 m) screen x: {len(fx)} samples, under the buttons (>0.68): {sum(1 for v in fx if v > 0.68)} ({100 * sum(1 for v in fx if v > 0.68) / max(1, len(fx)):.0f}%), behind the stick (<0.18): {sum(1 for v in fx if v < 0.18)}; Suds feet below 96% of the height: {sum(1 for v in fy if v > 0.96)} of {len(fy)}'); print(f'frame time: mean {sum(ft)/len(ft):.1f} ms, median {ft[len(ft)//2]:.1f}, p95 {ft[int(len(ft)*0.95)]:.1f} ({len(ft)} frames)'); print('numbers', S, 'mode at the end', mode); print('page errors:', len(errs), errs[:3]); print('frames', n)
