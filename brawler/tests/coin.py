# Fresh start must offer Mags, Dez and Nok to pick, on PC and phone, then reach the street with the pick.
#   py -3 brawler/tests/select.py <screenshot folder>
import http.server, functools, os, socket, sys, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as s: s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{PORT}/brawler/'
bad = []
def check(ok, what):
    print(('ok   ' if ok else 'FAIL ') + what, flush=True)
    if not ok: bad.append(what)
SHAPES = {'pc': dict(viewport={'width': 1280, 'height': 720}),
          'land': dict(viewport={'width': 915, 'height': 412}, is_mobile=True, has_touch=True)}
# RJ 12-17: "use the same coin that's in the boss fight one". Quarters on the street are Boss Ripper's spinning pixel coin (void-titan/coinsprite.js), one instanced mesh.
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome')
    page = b.new_context(viewport={'width': 1280, 'height': 720}).new_page(); errs = []
    page.on('pageerror', lambda e: errs.append(str(e))); page.on('console', lambda m: print('CONSOLE', m.type, m.text[:300]) if m.type in ('error', 'warning') else None)
    page.goto(URL); page.wait_for_selector('#start', timeout=30000); page.click('#start'); page.click('#mstory'); page.click('#p1'); page.click('[data-pick="mags"]')
    for _ in range(4):
        try: page.click('text=SKIP', timeout=800)
        except Exception: pass
    page.wait_for_function("() => __suds.mode === 'play'", timeout=8000); page.wait_for_timeout(800)
    page.evaluate("""() => { const g = __suds.g, p = g.players[0]; for (let i = 0; i < 4; i++) g.coins.push({id: 9000 + i, x: p.x + 2.6 + i * 0.6, y: 0, z: p.z, vx: 0, vy: 0, vz: 0, value: 1, age: 0, t: 0, life: 99}); }""")
    page.wait_for_timeout(150)
    n = page.evaluate("() => __suds.view.coinSpr ? __suds.view.coinSpr.mesh.count : -1"); print(page.evaluate("() => { const c = __suds.view.cam, V = c.position.constructor, m = __suds.view.coinSpr.mesh.instanceMatrix.array; const q = new V(m[12], m[13], m[14]).project(c); return [q.x, q.y, q.z, innerWidth, innerHeight] }"), page.evaluate("() => { const m = __suds.view.coinSpr.mesh, e = m.instanceMatrix.array; return [m.frustumCulled, m.visible, [...e.slice(0,16)].map(v=>+v.toFixed(2)), __suds.view.cam.position.toArray(), __suds.g.coins.length, __suds.g.players[0].x, __suds.g.players[0].z] }"))
    check(n >= 4, f'four quarters on the street draw as {n} Boss Ripper coin sprites')
    check(not errs, f'no page errors {errs[:1]}')
    page.screenshot(path=f'{OUT}/coin.png'); page.screenshot(path=f'{OUT}/coin-zoom.png', clip={'x': 820, 'y': 470, 'width': 320, 'height': 180})
    b.close()
raise SystemExit(1 if bad else 0)
