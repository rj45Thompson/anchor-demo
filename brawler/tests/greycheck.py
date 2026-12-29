# hero colour: still of the hero at start and after two area changes. py -3 greycheck.py <tree root | live url> <out prefix>
import sys, os, io, http.server, functools, socket, threading
from playwright.sync_api import sync_playwright
from PIL import Image
A = sys.argv[1]; OUT = sys.argv[2]
if A.startswith('http'): BASE = A
else:
    class Q(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
        def log_message(self, *a): pass
    with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
    threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=os.path.abspath(A))).serve_forever, daemon=True).start(); BASE = f'http://127.0.0.1:{PORT}/brawler/index.html'
def sat(im):
    px = im.convert('HSV').getdata(); n = [p[1] for p in px if p[2] > 40]; return sum(n) / max(1, len(n))
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); ctx = b.new_context(viewport={'width': 844, 'height': 390}, device_scale_factor=2, is_mobile=True, has_touch=True); page = ctx.new_page(); errs = []
    page.on('pageerror', lambda e: errs.append(str(e))); page.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    page.goto(BASE + '?autostart=story'); page.wait_for_timeout(2500)
    for _ in range(3):
        try: page.click('text=SKIP', timeout=800)
        except Exception: pass
    page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=60000); page.wait_for_timeout(2500)
    def shot(tag):
        page.evaluate("() => { const g = __suds.g; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.players[0].state = 'idle'; }"); page.wait_for_timeout(600)
        a = page.evaluate("() => { const p = __suds.g.players[0], s = __suds.view.screen(p.x, 1.0, p.z); return [s.x, s.y]; }"); x, y = int(a[0] * 2), int(a[1] * 2)
        im = Image.open(io.BytesIO(page.screenshot(type='jpeg', quality=90))).crop((x - 120, y - 200, x + 120, y + 160)); im.save(f'{OUT}_{tag}.jpg'); print(tag, 'saturation', round(sat(im), 1), flush=True)
    shot('start')
    for ar in ('yards', 'market'):
        page.evaluate("(ar) => { const g = __suds.g; g.area = ar; }", ar); page.wait_for_timeout(1500)
    page.evaluate("() => { const g = __suds.g; g.area = 'market'; }"); page.wait_for_timeout(500); shot('after2')
    print('area', page.evaluate("() => __suds.view.areaId"), 'errors', errs[:3]); b.close()
