# The street weapons: held at rest and mid-swing in the three wear stages (fresh, worn, nearly broken), lying on the street, and a real pick-up by the grab button.   py -3 brawler/tests/weaponstill.py <out folder> [local|url]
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
KINDS = ['pipe', 'bottle', 'binlid', 'sign']; HP = {'pipe': (8, 4, 1), 'bottle': (3, 2, 1), 'binlid': (7, 4, 1), 'sign': (6, 3, 1)}; ok = True
def say(c, m):
    global ok; ok = ok and c; print(('ok   ' if c else 'FAIL ') + m, flush=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); ctx = b.new_context(viewport={'width': 844, 'height': 390}, device_scale_factor=2); page = ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(BASE + '?autostart=story&intro=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    page.evaluate("() => { const g = __suds.g; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.players[0].hp = 1e5; g.players[0].x = 8; g.players[0].z = 2; g.objects = []; }"); page.wait_for_timeout(800)
    def crop(w=250, h=230, yy=1.15):
        s = page.evaluate("(yy) => { const p = __suds.g.players[0], s = __suds.view.screen(p.x + 0.35 * p.face, yy, p.z); return [s.x, s.y]; }", yy); im = Image.open(io.BytesIO(page.screenshot())); x, y = int(s[0] * 2), int(s[1] * 2)
        return im.crop((max(0, x - w), max(0, y - h), min(im.width, x + w), min(im.height, y + h)))
    held, swing = [], []
    for k in KINDS:
        for st, hp in enumerate(HP[k]):
            page.evaluate("([k, hp]) => { const p = __suds.g.players[0]; p.hold = {kind: k, hp}; p.state = 'idle'; p.face = 1; }", [k, hp]); page.wait_for_timeout(500)
            im = crop(); ImageDraw.Draw(im).text((8, 6), f'{k} stage {st} (hp {hp})', fill=(255, 255, 255)); held.append(im); im.save(os.path.join(OUT, f'held-{k}-{st}.png'))
            page.keyboard.press('KeyU'); page.wait_for_timeout(210); im2 = crop(); ImageDraw.Draw(im2).text((8, 6), f'{k} stage {st} swing', fill=(255, 255, 255)); swing.append(im2); im2.save(os.path.join(OUT, f'swing-{k}-{st}.png')); page.wait_for_timeout(700)
    def sheet(ims, name):
        w, h = ims[0].size; s = Image.new('RGB', (w * 3, h * 4))
        for i, im in enumerate(ims): s.paste(im, ((i % 3) * w, (i // 3) * h))
        s.resize((s.width // 2, s.height // 2)).save(os.path.join(OUT, name))
    sheet(held, 'sheet-held.png'); sheet(swing, 'sheet-swing.png')
    # lying on the street + a real pick-up with the grab button
    page.evaluate("() => { const p = __suds.g.players[0]; p.hold = null; p.x = 6; p.z = 2; p.face = 1; __suds.g.objects = ['pipe', 'bottle', 'binlid', 'sign'].map((k, i) => ({id: 900 + i, kind: k, x: 7.2 + i * 1.1, z: 2.2, hp: __suds.core.OBJECT_KINDS[k].hp})); }"); page.wait_for_timeout(900)
    Image.open(io.BytesIO(page.screenshot())).save(os.path.join(OUT, 'lying.png'))
    for i, k in enumerate(KINDS):
        page.evaluate("([x]) => { const p = __suds.g.players[0]; p.hold = null; p.state = 'idle'; p.x = x - 0.3; p.z = 2.2; p.face = 1; }", [7.2 + i * 1.1]); page.wait_for_timeout(300)
        page.keyboard.press('KeyG'); page.wait_for_timeout(500)
        h = page.evaluate("() => __suds.g.players[0].hold && __suds.g.players[0].hold.kind"); say(h == k, f'the grab button picks up the {k}: holding {h}')
    say(not errs, f'no page errors {errs[:2]}'); b.close()
sys.exit(0 if ok else 1)
