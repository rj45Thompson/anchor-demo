# A fighter in motion at phone size: the pigeon (dock rat) next to Suds, idle -> walking -> hit -> knocked about; 12 crops side by side. py -3 brawler/tests/lodstill.py <out png> [kind]
import io, sys, os, http.server, functools, socket, threading
from playwright.sync_api import sync_playwright
from PIL import Image
OUT = os.path.abspath(sys.argv[1]); KIND = sys.argv[2] if len(sys.argv) > 2 else 'pigeon'
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()
with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); ctx = b.new_context(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True, device_scale_factor=2); page = ctx.new_page()
    page.goto(f'http://127.0.0.1:{PORT}/brawler/?autostart=story&intro=0&zone=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    page.evaluate("""(k) => { const g = __suds.g, p = g.players[0]; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); p.x = 14; p.z = 2; p.face = 1; p.hp = 9999; window.__f = __suds.core.spawnForTest(g, k, p.x + 1.6, p.z); window.__f.hp = window.__f.max = 9999; g.spawnT = 1e9; }""", KIND)
    ims = []
    def shot(): 
        fx = page.evaluate("() => { const v = __suds.view, f = window.__f; const s = v.screen(f.x, 1.0, f.z); return [s.x, s.y]; }")
        im = Image.open(io.BytesIO(page.screenshot())); x, y = int(fx[0] * 2), int(fx[1] * 2); ims.append(im.crop((max(0, x - 180), max(0, y - 260), x + 180, y + 260)))
    page.evaluate("() => { window.__f.frozen = true; }")
    for i in range(3): page.wait_for_timeout(250); shot()   # idle, held still
    page.evaluate("() => { const f = window.__f, p = __suds.g.players[0]; f.frozen = false; f.goal = null; f.vx = -2.5; f.state = 'walk'; }")
    for i in range(3): page.wait_for_timeout(180); shot()
    for k in ('KeyU', 'KeyI', 'KeyO'): page.keyboard.press(k); page.wait_for_timeout(110); shot()
    page.evaluate("() => { const f = window.__f; f.frozen = false; __suds.core.damage(__suds.g, f, 5, 1, 7, true, __suds.g.players[0]); }")
    for i in range(3): page.wait_for_timeout(160); shot()
    b.close()
sheet = Image.new('RGB', (360 * 6, 520 * 2))
for i, im in enumerate(ims[:12]): sheet.paste(im, ((i % 6) * 360, (i // 6) * 520))
sheet.save(OUT); print('saved', OUT)
