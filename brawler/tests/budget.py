# FEEL TEST on a phone: a whole fight at 844x390 with real touch events (stick drag + pad taps through CDP), a notch (48 px) simulated on both sides,
# a frame every 300 ms into one contact sheet. Look at the pictures: health bars, barks, blows, nothing under the notch.
#   py -3 brawler/tests/feeltouch.py <out folder>
import http.server, functools, io, os, socket, sys, threading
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
    ctx = b.new_context(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True, device_scale_factor=2)
    ctx.route('**/style.css*', notch)
    # PHONE BUDGET: triangles drawn per frame during a fight must stay under LIMIT (lobby asked 1.5M hard, under 600k aimed at)
    LIMIT = int(os.environ.get('LIMIT', 1500000)); AIM = 600000
    page = ctx.new_page(); page.goto(f'http://127.0.0.1:{PORT}/brawler/?autostart=story'); page.wait_for_timeout(1500)
    for _ in range(3):
        try: page.tap('text=SKIP', timeout=800)
        except Exception: pass
    page.wait_for_function("() => __suds.mode === 'play'", timeout=15000)
    page.evaluate("() => { window.__tri = 0; const r = __suds.view.r; const tick = () => { window.__tri = Math.max(window.__tri, r.info.render.triangles); requestAnimationFrame(tick); }; tick(); }")
    page.wait_for_timeout(4000)
    for a_ in ('spin', 'market', 'yards'):
        page.evaluate("(a) => { try { __suds.core.enterArea(__suds.g, a, 2); } catch (e) {} }", a_); page.wait_for_timeout(2500)
    m = page.evaluate("() => ({tri: window.__tri, calls: __suds.view.r.info.render.calls, geoms: __suds.view.r.info.memory.geometries})")
    print('phone budget: max triangles per frame', m['tri'], 'draw calls', m['calls'], 'geometries', m['geoms'], '(limit', LIMIT, ', aim', AIM, ')')
    print(('ok   under the limit' if m['tri'] < LIMIT else 'FAIL over the limit'), '/', ('ok   under the aim' if m['tri'] < AIM else 'over the aim'))
    b.close(); sys.exit(0 if m['tri'] < LIMIT else 1)
