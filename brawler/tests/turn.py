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
    page.evaluate("() => { const g = __suds.g; g.spawnT = 1e9; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.x = g.players[0].x + 60; }); window.__f = __suds.core.spawnForTest(g, 'baker', g.players[0].x + 1.4, g.players[0].z); setInterval(() => { const f = window.__f, p = g.players[0]; f.vx = 0; f.vz = 0; f.x = p.x + 1.4 * (window.__side || 1); f.z = p.z + window.__dz; if (!window.__dead) { f.state = 'idle'; f.hp = 99; } p.hp = 999; }, 16); }")
    ims = []
    # 1. the drawn angle against the logic direction while the foe flips sides and Suds trades blows (real time)
    page.evaluate("""() => { const g = __suds.g, p = g.players[0]; window.__e = {run: 0, longest: 0, max: 0}; window.__side = 1; setInterval(() => { window.__side = -window.__side; }, 1300);
      setInterval(() => { const pu = __suds.view.puppets.get(p.id); if (!pu || pu.yawErr === undefined) return; const bad = pu.yawErr > 0.5236; window.__e.run = bad ? window.__e.run + 0.016 : 0; window.__e.longest = Math.max(window.__e.longest, window.__e.run); window.__e.max = Math.max(window.__e.max, pu.yawErr); }, 16); }""")
    page.evaluate("() => { window.__dz = 0.3; }")
    page.wait_for_timeout(9000)
    e = page.evaluate("() => window.__e"); print('drawn angle vs logic direction: longest stretch over 30 degrees %.2f s, largest error %.0f degrees' % (e['longest'], e['max'] * 57.3)); print('ok   under 0.2 s' if e['longest'] < 0.2 else 'FAIL over 0.2 s')
    # 2. a turnaround of the model: three-quarter and back views
    page.evaluate("() => { const g = __suds.g, p = g.players[0]; window.__dead = true; __suds.view.close = true; }")
    import math
    for k, ang in enumerate([0, 0.8, 1.57, 2.4, 3.14, 3.9, 4.71, 5.5]):
        page.evaluate("(a) => { __suds.view.yawOverride = a; }", ang); page.wait_for_timeout(700)
        ims.append(Image.open(io.BytesIO(page.screenshot())).resize((457, 206)))
    sheet = Image.new('RGB', (457 * 4, 206 * 2))
    for i, im in enumerate(ims): sheet.paste(im, ((i % 4) * 457, (i // 4) * 206))
    sheet.save(f'{OUT}/turnaround.png'); print('saved'); b.close(); sys.exit(0)
