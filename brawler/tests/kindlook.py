# One look at every kind: 4 enlarged frames about 60 ms apart while it walks and 4 while it strikes (feet sliding, hands not holding, bodies through each other, pipe turned wrong).   py -3 brawler/tests/kindlook.py <out folder> [local|url]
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
    b = pw.chromium.launch(channel='chrome'); ctx = b.new_context(viewport={'width': 844, 'height': 390}, device_scale_factor=2); page = ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e) + ' | ' + str(getattr(e, 'stack', ''))[:400]))
    page.goto(BASE + '?autostart=story&intro=0&cloth=1'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    def strip(name, id_expr, frames=4, gap=0.0):
        ims = []; ts = []
        for _ in range(frames):
            s = page.evaluate("(e) => { const f = eval(e), V = __suds.view, a = V.screen(f.x, 1.0, f.z); return [a.x, a.y, f.state, f.move]; }", id_expr); t = time.time(); raw = page.screenshot(type='jpeg', quality=80); ts.append(t); im = Image.open(io.BytesIO(raw)); x, y = int(s[0] * 2), int(s[1] * 2)
            c = im.crop((max(0, x - 150), max(0, y - 190), x + 150, y + 150)).resize((450, 510)); ImageDraw.Draw(c).text((4, 4), f'{name} {s[2]} {s[3] or ""}', fill=(255, 255, 0)); ims.append(c)
            if gap: page.wait_for_timeout(int(gap * 1000))
        print(name, 'frame gaps ms', [round((ts[i + 1] - ts[i]) * 1000) for i in range(len(ts) - 1)], flush=True); return ims
    sheets = []
    for kind in ('hero', 'pigeon', 'baker', 'karate', 'presser'):
        page.evaluate("([kind]) => { const g = __suds.g, C = __suds.core, p = g.players[0]; g.fighters.filter((f) => f.team === 1).forEach((f) => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.fighters = [p]; p.hp = 1e5; p.x = 22; p.z = 2.2; p.face = 1; p.hold = kind === 'hero' ? {kind: 'pipe', hp: 8} : null; p.state = 'idle';\n  if (kind !== 'hero') { const f = C.spawnForTest(g, kind, 26.5, 2.2); f.hp = f.max = 1e6; f.think = 0.3; window.__ff = f; } else window.__ff = p; }", [kind]); page.wait_for_timeout(300)
        if kind == 'hero': page.keyboard.down('KeyD'); page.wait_for_timeout(500)
        walk = strip(kind + ' walk', 'window.__ff')
        if kind == 'hero': page.keyboard.up('KeyD'); page.evaluate("() => __suds.press('LP')"); page.wait_for_timeout(40)
        else:
            for _ in range(60):
                st = page.evaluate("() => window.__ff.state"); 
                if st == 'attack': break
                page.wait_for_timeout(50)
        hit = strip(kind + ' strike', 'window.__ff')
        row = Image.new('RGB', (450 * 8, 510)); [row.paste(im, (i * 450, 0)) for i, im in enumerate(walk + hit)]; row.save(os.path.join(OUT, f'{kind}.png')); sheets.append(row)
    print('errors', errs[:2]); b.close()
