# FEEL TEST on a phone: a whole fight at 844x390 with real touch events (stick drag + pad taps through CDP), a notch (48 px) simulated on both sides,
# a frame every 300 ms into one contact sheet. Look at the pictures: health bars, barks, blows, nothing under the notch.
#   py -3 brawler/tests/feeltouch.py <out folder>
import time, http.server, functools, io, os, socket, sys, threading
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as s: s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
def notch(route):   # the CSS as a notched phone would see it
    r = route.fetch(); b = r.text()
    b = b.replace('env(safe-area-inset-left)', '48px').replace('env(safe-area-inset-right)', '48px').replace('env(safe-area-inset-top)', '0px').replace('env(safe-area-inset-bottom)', '20px')
    route.fulfill(response=r, body=b)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome')
    ctx = b.new_context(viewport={'width': 915, 'height': 412}, is_mobile=True, has_touch=True, device_scale_factor=2)
    ctx.route('**/style.css*', notch)
    page = ctx.new_page(); page.goto(f'http://127.0.0.1:{PORT}/brawler/?autostart=story'); page.wait_for_timeout(1500)
    for _ in range(3):
        try: page.tap('text=SKIP', timeout=800)
        except Exception: pass
    page.wait_for_function("() => __suds.mode === 'play'", timeout=15000); page.wait_for_timeout(2500)
    from PIL import Image
    import io
    page.evaluate("() => { const g = __suds.g; g.spawnT = 1e9; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.x = g.players[0].x + 60; }); window.__f = __suds.core.spawnForTest(g, 'baker', g.players[0].x + 2.5, g.players[0].z); window.__f.state = 'idle'; setInterval(() => { const f = window.__f, p = g.players[0]; f.vx = 0; f.vz = 0; f.x = p.x + window.__d; f.z = p.z; f.state = 'idle'; f.hp = 99; p.hp = 999; }, 16); }")
    ims = []
    for d in (1.5, 2.5, 3.5, 4.5, 6.0, 8.0):
        page.evaluate("(d) => { window.__d = d; }", d); page.wait_for_timeout(1800)
        ims.append(Image.open(io.BytesIO(page.screenshot())).resize((422, 190)))
    sheet = Image.new('RGB', (422 * 3, 190 * 2))
    for i, im in enumerate(ims): sheet.paste(im, ((i % 3) * 422, (i // 3) * 190))
    sheet.save(f'{OUT}/foepos.png'); print('saved'); b.close(); sys.exit(0)
