# Close-ups of the fist on a weapon: at rest and in the swing, facing right and left, three wear stages.   py -3 brawler/tests/weaponfist.py <out folder> <kind[,kind...]> [local|url]
import io, sys, os, http.server, functools, socket, threading
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True); KINDS = sys.argv[2].split(','); BASE = sys.argv[3] if len(sys.argv) > 3 else 'local'
if BASE == 'local':
    ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
    class Q(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
        def log_message(self, *a): pass
    with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
    threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start(); BASE = f'http://127.0.0.1:{PORT}/brawler/'
HP = {'pipe': (8, 4, 1), 'bottle': (3, 2, 1), 'binlid': (7, 4, 1), 'sign': (6, 3, 1)}
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); ctx = b.new_context(viewport={'width': 844, 'height': 390}, device_scale_factor=3); page = ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(BASE + '?autostart=story&intro=0&cloth=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    page.evaluate("() => { const g = __suds.g; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.players[0].hp = 1e5; g.players[0].x = 12; g.players[0].z = 2; g.objects = []; }"); page.wait_for_timeout(600)
    def fist(label, w=140):
        s = page.evaluate("() => { const V = __suds.view, p = __suds.g.players[0], B = V.puppets.get(p.id).actor.bones, v = V.clothV[0]; B.RightHand.getWorldPosition(v); const s = V.screen(v.x, v.y, v.z); return [s.x, s.y]; }"); im = Image.open(io.BytesIO(page.screenshot())); x, y = int(s[0] * 3), int(s[1] * 3)
        c = im.crop((max(0, x - w * 3 // 2), max(0, y - w * 3 // 2), x + w * 3 // 2, y + w * 3 // 2)); dr = ImageDraw.Draw(c); dr.text((6, 4), label, fill=(255, 255, 255)); cx = c.width // 2; cy = c.height // 2; dr.ellipse((cx - 7, cy - 7, cx + 7, cy + 7), outline=(255, 255, 0), width=2)   # the yellow ring is the right-hand bone
        c.save(os.path.join(OUT, label.replace(' ', '_') + '.png')); return c
    frames = []
    for k in KINDS:
        for face in (1, -1):
            for st, hp in enumerate(HP[k][:1] if os.environ.get('STAGE0') else HP[k]):
                page.evaluate("([k, hp, face]) => { const p = __suds.g.players[0]; p.hold = {kind: k, hp}; p.state = 'idle'; p.face = face; p.move = null; }", [k, hp, face]); page.wait_for_timeout(600)
                frames.append(fist(f'{k} stage {st} {"right" if face > 0 else "left"} rest'))
                page.evaluate("() => __suds.press('LP')")
                for ms in (70, 110, 150):   # wind-up, the hit, follow-through
                    page.wait_for_timeout(ms); frames.append(fist(f'{k} stage {st} {"right" if face > 0 else "left"} swing {ms}'))
                page.wait_for_timeout(900)
    w, h = frames[0].size; cols = 8; rows = (len(frames) + cols - 1) // cols; s = Image.new('RGB', (w * cols, h * rows))
    for i, im in enumerate(frames): s.paste(im, ((i % cols) * w, (i // cols) * h))
    s.save(os.path.join(OUT, 'fists-' + '-'.join(KINDS) + '.png')); print('sheet', s.size, 'errors', errs[:2]); b.close()
