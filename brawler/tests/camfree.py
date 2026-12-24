# RJ 12-23: "Suds walks out of the picture". A scripted player (real keys) walks a whole street, turns back, jumps, changes lanes, is thrown, with the street's own gang;
# every frame: Suds' centre inside the free field (sideways 22-62% of the width, upright 25-75%), head and feet inside the picture, camera never jumps > 0.25 m a frame.
#   py -3 brawler/tests/camfree.py [local|url]   (DUR=seconds per format)
import io, sys, os, random, http.server, functools, socket, threading
from playwright.sync_api import sync_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'local'; random.seed(3); DUR = float(os.environ.get('DUR', 45))
if BASE == 'local':
    ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
    class Q(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
        def log_message(self, *a): pass
    with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
    threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start(); BASE = f'http://127.0.0.1:{PORT}/brawler/'
bad = []
def check(ok, what):
    print(('ok   ' if ok else 'FAIL ') + what, flush=True)
    if not ok: bad.append(what)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome')
    for name, vw, vh in (('sideways', 844, 390), ('upright', 390, 844)):
        ctx = b.new_context(viewport={'width': vw, 'height': vh}, is_mobile=True, has_touch=True); page = ctx.new_page(); errs = []
        page.on('pageerror', lambda e: errs.append(str(e)))
        page.goto(BASE + '?autostart=story&intro=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
        page.evaluate("""() => { window.__c = []; let last = null; (function t() { const g = __suds.g, p = g.players[0], v = __suds.view, w = innerWidth, h = innerHeight;
          if (p && v.camX != null) { const c = v.screen(p.x, 1.0, p.z), hd = v.screen(p.x, 1.95 + Math.max(0, p.y || 0), p.z), ft = v.screen(p.x, Math.max(0, p.y || 0), p.z), a = v.screen(p.x - 0.5, 1.2, p.z), b = v.screen(p.x + 0.5, 1.2, p.z);
            window.__c.push([c.x / w, hd.y / h, ft.y / h, v.camX, a.x / w, b.x / w, v.free ? v.free[0] : 0, v.free ? v.free[1] : 1, p.state, g.area, v.shot ? 1 : 0, g.players.length, g.fighters.length, ft.y / h - hd.y / h, v.screen(p.x, 0, -0.4).y / h, p.z, v.zoom, v.tune.far, v.reach || 0, v.hy || 0, v.feetAdj || 0, performance.now()]); } requestAnimationFrame(t); })(); setInterval(() => { const p = __suds.g.players[0]; if (p.hp < 80) p.hp = 150; }, 200); }""")
        import time; shots = []; lastshot = -9; t0 = time.time(); keys = ['KeyD', 'KeyA', 'KeyW', 'KeyS']; hold = 'KeyD'; nxt = 0; ph = 0
        while time.time() - t0 < DUR:
            n = time.time() - t0
            if n >= nxt:
                for k in keys: page.keyboard.up(k)
                r = random.random(); ph += 1
                hold = 'KeyD' if ph % 7 not in (3, 4) else 'KeyA'   # mostly forward, sometimes back
                page.keyboard.down(hold)
                if r < 0.3: page.keyboard.down('KeyW' if random.random() < .5 else 'KeyS')
                if r > 0.8: page.keyboard.press('Space')
                if r > 0.9: page.evaluate("() => { const p = __suds.g.players[0]; p.vx = -9; p.vy = 5; p.state = 'down'; }")
                if 0.4 < r < 0.6: page.keyboard.press('KeyU')
                nxt = n + random.uniform(1.2, 3.0)
            if os.environ.get('SHEET') and n - lastshot >= 1.6: shots.append(page.screenshot()); lastshot = n
            page.wait_for_timeout(100)
        for k in keys: page.keyboard.up(k)
        c = page.evaluate('() => window.__c'); ctx.close()
        for i in range(len(c)): c[i].insert(13, 0) if False else None
        if shots:
            from PIL import Image, ImageDraw
            ims = [Image.open(io.BytesIO(x)) for x in shots[:16]]; w0, h0 = ims[0].size; k = 0.5 if vw > vh else 0.4; tw, th = int(w0 * k), int(h0 * k); cols = 4 if vw > vh else 8; rows = (len(ims) + cols - 1) // cols
            sh = Image.new('RGB', (tw * cols, th * rows))
            for i, im in enumerate(ims): sh.paste(im.resize((tw, th)), ((i % cols) * tw, (i // cols) * th))
            sh.save(os.path.join(os.environ['SHEET'], f'camfree-{name}.png'))
        c2 = []; skip = 0; adj = []
        for i, x in enumerate(c):
            if i and x[9] != c[i-1][9]: skip = 70   # a new street: the camera cuts, once
            if skip > 0: skip -= 1; continue
            adj.append(bool(c2) and len(c2) and adj_prev(i, c, c2) ) if False else None; c2.append(x); x.append(i)
        c = c2; n = len(c); js = [(i, round(c[i][3]-c[i-1][3],1), c[i][8], c[i][9]) for i in range(1, n) if c[i][-1] == c[i-1][-1] + 1 and i > 8 and c[i][8] not in ('down', 'hurt', 'ko') and abs(c[i][3]-c[i-1][3]) / max(1.0, (c[i][-2] - c[i-1][-2]) / (1000 / 60)) > 0.25][:5]; print('jumps', js); hb = [(round(x[1],2), round(x[2],2), x[8]) for x in c if not (0.02 <= x[1] and x[2] <= 0.98)][:5]; print('headfeet', hb)
        fr = lambda r: sum(1 for x in c if r(x)); jmp = max((abs(c[i][3] - c[i-1][3]) / max(1.0, (c[i][-2] - c[i-1][-2]) / (1000 / 60)) for i in range(1, n) if c[i][-1] == c[i-1][-1] + 1 and i > 8 and c[i][8] not in ('down', 'hurt', 'ko')), default=0)   # metres per 60th of a second: a slow frame (a busy PC) is not a camera jump   # not the first frames, not while he is flying
        inside = fr(lambda x: x[6] <= x[0] <= x[7]); body = fr(lambda x: 0.02 <= x[1] and x[2] <= 0.98); wid = fr(lambda x: x[4] >= x[6] - 0.04 and x[5] <= x[7] + 0.04)
        bads = [(round(x[0],2), x[8], round(x[3],1), x[10], x[11], x[12]) for x in c if not x[6] <= x[0] <= x[7]][:6]; print(bads)
        hs = sorted(x[13] for x in c if x[8] in ('idle', 'walk') and x[13] > 0); lo, hi = hs[len(hs)//50], hs[-len(hs)//50 - 1]; wall = fr(lambda x: 0 < x[14] < 0.85)
        import collections; bz = collections.defaultdict(list)
        for x in c:
            if x[8] in ('idle','walk'): bz[(round(x[15]), round(x[20],1))].append(x[13])
        ex = sorted((x for x in c if x[8] in ('idle','walk') and x[13] > 0), key=lambda x: x[13]); print('low', [(round(x[13],2), round(x[15],1), round(x[16],2), round(x[17],2), round(x[19],2)) for x in ex[len(ex)//50:len(ex)//50+2]], 'high', [(round(x[13],2), round(x[15],1), round(x[16],2), round(x[17],2), round(x[19],2)) for x in ex[-len(ex)//50-3:-len(ex)//50-1]])
        print({k: round(sum(v)/len(v),2) for k, v in sorted(bz.items()) if len(v) > 15})
        print(f'size (head to feet, share of height) 2-98%: {lo:.2f}-{hi:.2f} ratio {hi/lo:.2f}; wall base in the picture {wall}/{n}')
        check(hi / lo <= 1.25, f'{name}: size steady within 25% ({hi/lo:.2f})'); check(wall >= n * 0.99, f'{name}: the wall base (horizon) is in the picture ({wall}/{n})')
        print(f'{name}: {n} frames; centre in the free field {inside}; head+feet in the picture {body}; arms span in the field (+-4%) {wid}; max camera step {jmp:.3f} m; errors {errs[:2]}')
        check(inside == n, f'{name}: Suds inside the free field in 100% of frames ({inside}/{n})'); check(body >= n * 0.99, f'{name}: head and feet in the picture'); check(jmp <= 0.251, f'{name}: camera step {jmp:.3f} <= 0.25 m')
    b.close()
raise SystemExit(1 if bad else 0)
