# Cloth proof: close-ups of Suds' headband tails at rest, running, kicking and falling (sideways), plus CLOTH ms.   py -3 brawler/tests/clothstill.py <out folder> [local|url]
import io, sys, os, http.server, functools, socket, threading, time, json
from playwright.sync_api import sync_playwright
from PIL import Image
OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True); BASE = sys.argv[2] if len(sys.argv) > 2 else 'local'
if BASE == 'local':
    ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
    class Q(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
        def log_message(self, *a): pass
    with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
    threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start(); BASE = f'http://127.0.0.1:{PORT}/brawler/'
frames = []
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); page = b.new_page(viewport={'width': 844, 'height': 390}); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(BASE + '?autostart=story&intro=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    page.evaluate("() => { const g = __suds.g; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.players[0].hp = 1e5; }")
    def shot(name, w=300, h=300, yy=1.45, big=2):
        s = page.evaluate("(yy) => { const p = __suds.g.players[0], s = __suds.view.screen(p.x, yy, p.z); return [s.x, s.y]; }", yy); im = Image.open(io.BytesIO(page.screenshot())); x, y = int(s[0]), int(s[1])
        c = im.crop((max(0, x - w // 2), max(0, y - h // 2), min(im.width, x + w // 2), min(im.height, y + h // 2))).resize((w * big, h * big), Image.LANCZOS); c.save(os.path.join(OUT, name + '.png')); frames.append(c)
    page.wait_for_timeout(2500); shot('1-rest'); shot('c1-rest', 120, 120, 1.7, 5); frames.pop()
    page.keyboard.down('ArrowRight'); page.wait_for_timeout(900); shot('2-run-a'); page.wait_for_timeout(300); shot('2-run-b'); page.keyboard.up('ArrowRight'); page.wait_for_timeout(120); shot('3-stop'); shot('c3-stop', 160, 160, 1.7, 4); frames.pop()
    page.wait_for_timeout(2000); page.keyboard.press('KeyK'); page.wait_for_timeout(110); shot('4-kick-a'); page.wait_for_timeout(120); shot('4-kick-b'); shot('c4-kick', 160, 160, 1.7, 4); frames.pop(); page.wait_for_timeout(1500)
    page.evaluate("() => { const p = __suds.g.players[0]; p.hp = 1e5; p.vx = -6; p.vy = 5; p.state = 'ko'; p.t = 0; }"); page.wait_for_timeout(180); shot('5-fall-a'); page.wait_for_timeout(350); shot('5-fall-b'); shot('c5-fall', 200, 200, 1.4, 3); frames.pop(); page.wait_for_timeout(900); shot('5-fall-c')
    ms = page.evaluate("() => globalThis.__clothMs"); strips = page.evaluate("() => __suds.view.cloth.on")
    print(f'CLOTH ms per frame (1 Suds, 2 tails, desktop headless): {ms:.3f}; cloth on: {strips}; page errors {errs}', flush=True)
    b.close()
w = frames[0].width; sheet = Image.new('RGB', (w * 4, frames[0].height * ((len(frames) + 3) // 4)))
for i, f in enumerate(frames): sheet.paste(f, ((i % 4) * w, (i // 4) * f.height))
sheet.save(os.path.join(OUT, 'sheet.png')); print('sheet', sheet.size)
