# Does every foe stand out from the street behind it? Per street and place: the same frame twice, the foe hidden and shown; at the foe's OUTLINE the pixels must differ by at least 25% (mean of the channel difference / 255, taken on a 3 px ring just inside the silhouette).
#   py -3 brawler/tests/foecontrast.py <out folder> [local|url]     writes sheet.png and prints the table; exit 1 if any place is under 25%
import io, sys, os, http.server, functools, socket, threading
import numpy as np
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
from scipy import ndimage
OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True); BASE = sys.argv[2] if len(sys.argv) > 2 else 'local'
if BASE == 'local':
    ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
    class Q(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
        def log_message(self, *a): pass
    with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
    threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start(); BASE = f'http://127.0.0.1:{PORT}/brawler/'
STREETS = [('spin', 'pigeon', [8, 20, 33]), ('yards', 'pigeon', [10, 26, 44]), ('market', 'baker', [10, 28, 48]), ('ledger', 'karate', [10, 28, 46]), ('tower', 'presser', [8, 20, 34])]
SET = """([area, kind, x]) => { const g = __suds.g, C = __suds.core, p = g.players[0]; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; f.away = true; }); g.spawnT = 1e9; g.spawned = 99; g.beaten.push('bigcoo', 'crumb', 'auditor');
  C.enterArea(g, area, x); p.x = x; p.z = 2.2; p.face = 1; p.hp = 1e9; const f = C.spawnForTest(g, kind, x + 2.6, 2.2); f.hp = f.max = 1e9; f.frozen = true; f.face = -1; window.__f = f; }"""
def shot(page): return np.asarray(Image.open(io.BytesIO(page.screenshot())).convert('RGB')).astype(float)
rows = []; tiles = []; bad = 0
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); ctx = b.new_context(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True); page = ctx.new_page()
    page.goto(BASE + '?autostart=story&intro=0&zone=1' + os.environ.get('Q', '')); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    page.add_style_tag(content='#hud,#touch,#pads,#trail,#says,#banner,#helpline,#keyhints,#prompt{visibility:hidden!important}')
    for area, kind, xs in STREETS:
        best = None
        for x in xs:
            page.evaluate(SET, [area, kind, x]); page.wait_for_timeout(1800)
            A = shot(page); page.evaluate("() => { __f.away = true; }"); page.wait_for_timeout(120); B = shot(page); B2 = shot(page); page.evaluate("() => { __f.away = false; }"); page.wait_for_timeout(120)
            noise = np.abs(B - B2).max(axis=2); diff = np.abs(A - B).max(axis=2); mask = diff > max(18, 3 * noise.mean() + 12)
            mask = ndimage.binary_opening(mask, iterations=1); lab, n = ndimage.label(mask)
            if n == 0: contrast = 0.0
            else:
                big = np.argmax(ndimage.sum(mask, lab, range(1, n + 1))) + 1; m = lab == big; ring = m & ~ndimage.binary_erosion(m, iterations=3)
                contrast = float((np.abs(A - B).mean(axis=2)[ring]).mean() / 255)
            im = Image.fromarray(A.astype('uint8')); 
            if best is None or contrast < best[0]: best = (contrast, x, im)
        rows.append((area, kind, best[0], best[1])); ok = best[0] >= 0.25; bad += (not ok)
        d = ImageDraw.Draw(best[2]); d.rectangle((0, 0, 330, 16), fill=(0, 0, 0)); d.text((4, 2), f'{area} {kind} x={best[1]} outline contrast {100*best[0]:.0f}% ' + ('ok' if ok else 'UNDER 25%'), fill=(255, 255, 255)); tiles.append(best[2])
    b.close()
w, h = tiles[0].size; sheet = Image.new('RGB', (w * 2, h * 3))
for i, t in enumerate(tiles): sheet.paste(t, ((i % 2) * w, (i // 2) * h))
sheet.save(os.path.join(OUT, 'sheet.png'))
for area, kind, c, x in rows: print(f"{'ok  ' if c >= 0.25 else 'FAIL'} {area:7} {kind:8} worst place x={x}: outline contrast {100*c:.0f}%")
print('FAIL: %d streets under 25%%' % bad if bad else 'ok   every foe stands out from every street'); sys.exit(1 if bad else 0)
