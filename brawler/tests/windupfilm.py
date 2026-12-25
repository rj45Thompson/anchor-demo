# Wind-up films for the lobby master: the guard breaker (glow in the fist), a rat's jab (body moves from frame 0), the behind mark. py -3 brawler/tests/windupfilm.py <out folder> [local|url]
import io, sys, os, http.server, functools, socket, threading, time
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
SETUP = """([area, kind, side, move]) => { const g = __suds.g, C = __suds.core, p = g.players[0]; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.spawned = 99; g.beaten.push('bigcoo', 'crumb');
  C.enterArea(g, area, 20); p.x = 20; p.z = 2.2; p.face = 1; p.hp = 1e9; const f = C.spawnForTest(g, kind, 20 + side * 1.9, 2.2); f.hp = f.max = 1e9; f.face = -side; f.think = 9; window.__foe = f; window.__go = () => { f.goal = {move, patience: 9}; f.think = 0; }; window.__stopAt = null; }"""
def film(page, name, args, shots=9, span=0.6, label=''):
    page.evaluate(SETUP, args); page.wait_for_timeout(1200)
    page.evaluate("() => { window.__go(); }")
    t0 = time.time(); frames = []
    while len(frames) < shots and time.time() - t0 < 8:
        st = page.evaluate("() => ({s: __foe.state, t: __foe.t, m: __foe.move})")
        if st['s'] == 'attack' and st['m'] == args[3]:
            frames.append((st['t'], Image.open(io.BytesIO(page.screenshot()))))
        else: page.wait_for_timeout(15)
    if not frames: print('no frames', name); return
    w, h = frames[0][1].size; cols = 3; rows = (len(frames) + cols - 1) // cols; sheet = Image.new('RGB', (w * cols // 2, h * rows // 2))
    for i, (t, im) in enumerate(frames):
        im = im.resize((w // 2, h // 2)); d = ImageDraw.Draw(im); d.rectangle((0, 0, 110, 16), fill=(0, 0, 0)); d.text((4, 2), f'{label} t={t:.2f}s', fill=(255, 255, 255)); sheet.paste(im, ((i % cols) * w // 2, (i // cols) * h // 2))
    sheet.save(os.path.join(OUT, name + '.png')); print(name, [round(t, 2) for t, _ in frames])
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); ctx = b.new_context(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True); page = ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(BASE + '?autostart=story&intro=0&zone=1'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    page.add_style_tag(content='#trail,#says,#banner,#helpline,#keyhints{display:none!important}')
    film(page, 'breaker', ['ledger', 'presser', 1, 'breaker'], label='breaker')
    film(page, 'rat-jab', ['spin', 'pigeon', 1, 'jab'], label='rat jab')
    # behind: the hero faces away from the foe; the white arrow shows at his ring on that side
    page.evaluate(SETUP, ['ledger', 'baker', -1, 'kick']); page.wait_for_timeout(800); page.evaluate("() => { const g = __suds.g, d = __suds.core.spawnForTest(g, 'pigeon', 21.3, 2.2); d.hp = d.max = 1e9; d.frozen = true; g.players[0].face = 1; window.__go(); }")   # a frozen decoy in front keeps him facing right while the Butcher comes from behind
    page.wait_for_function("() => document.querySelector('#behindMark').classList.contains('on')", timeout=8000); page.wait_for_timeout(480)
    Image.open(io.BytesIO(page.screenshot())).save(os.path.join(OUT, 'behind-mark.png'))
    # a Dock Rat on Spin Street in front of the smoke, and Ledger Row's floor
    page.evaluate(SETUP, ['spin', 'pigeon', 1, 'jab']); page.wait_for_timeout(1500); page.screenshot(path=os.path.join(OUT, 'rat-spin.png'))
    page.evaluate(SETUP, ['ledger', 'karate', 1, 'kick']); page.wait_for_timeout(1500); page.screenshot(path=os.path.join(OUT, 'ledger-floor.png'))
    print('errors', errs[:2]); b.close()
