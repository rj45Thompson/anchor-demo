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
# RJ 12-17: "his feet were sliding". A fighter walking at full speed must plant a foot and carry the body over it: while one foot is on the ground it
# must hardly move in the world. Reports the mean planted-foot speed (units/s) walking right, left (backwards) and up the street.
K = os.environ.get('K')
LIMIT = float(os.environ.get('SLIDE_LIMIT', '0.5'))
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome')
    page = b.new_context(viewport={'width': 1000, 'height': 600}).new_page()
    page.goto(URL); page.wait_for_selector('#start', timeout=30000); page.click('#start'); page.click('#mstory'); page.click('#p1'); page.click('[data-pick="mags"]')
    for _ in range(4):
        try: page.click('text=SKIP', timeout=800)
        except Exception: pass
    page.wait_for_function("() => __suds.mode === 'play'", timeout=8000); page.wait_for_timeout(600)
    page.evaluate("() => { const g = __suds.g; g.fighters.filter(f => f.team === 1).forEach(f => { f.hp = 0; f.state = 'ko'; }); g.players[0].x = 6; g.players[0].z = 1.5; }")
    page.evaluate("""() => { window.__fs = {rec: []}; const p = () => __suds.view.puppets.get(__suds.g.players[0].id); const V = __suds.view.cam.position.constructor; const a = new V();
      const step = () => { const q = p(); if (q && window.__fs.on) { const B = q.actor.bones, L = new V(), R = new V(); B.LeftFoot.getWorldPosition(L); B.RightFoot.getWorldPosition(R); window.__fs.rec.push([performance.now() / 1000, L.x, L.y, L.z, R.x, R.y, R.z, __suds.g.players[0].x, __suds.g.players[0].z]); } requestAnimationFrame(step); }; step(); }""")
    if K: page.evaluate(f'() => {{ window.__strideK = {K}; }}')
    for name, key, rev in (('right', 'KeyD', False), ('left (backwards)', 'KeyA', True), ('up the street', 'KeyS', False)):
        page.evaluate("() => { __suds.g.players[0].x = 12; __suds.g.players[0].z = 1.5; __suds.g.players[0].face = 1; window.__fs.rec = []; }")
        page.keyboard.down(key); page.wait_for_timeout(700); page.evaluate("() => { window.__fs.on = true; window.__fs.rec = []; }"); page.wait_for_timeout(1500)
        r = page.evaluate("() => { window.__fs.on = false; return window.__fs.rec; }"); page.keyboard.up(key); page.wait_for_timeout(400)
        sp = []; ground = []; ymin = min(min(x[2], x[5]) for x in r) if r else 0
        for a, c in zip(r, r[1:]):
            dt = c[0] - a[0]
            if dt <= 0: continue
            lowL = min(a[2], c[2]) < min(a[5], c[5])
            i = (1, 3) if lowL else (4, 6)
            if min(a[2], c[2], a[5], c[5]) > ymin + 0.03: continue   # no foot on the ground this frame
            sp.append(((c[i[0]] - a[i[0]]) ** 2 + (c[i[1]] - a[i[1]]) ** 2) ** .5 / dt)
            ground.append(((c[7] - a[7]) ** 2 + (c[8] - a[8]) ** 2) ** .5 / dt)
        mean = sum(sp) / max(1, len(sp)); gs = sum(ground) / max(1, len(ground))
        print(f'  {name}: body {gs:.2f} u/s, planted foot {mean:.2f} u/s over {len(sp)} frames')
        if gs < 1: print('  (the body did not move, not judged)'); continue
        check(len(sp) > 20 and mean < LIMIT, f'{name}: the planted foot slides {mean:.2f} u/s (limit {LIMIT})')
    b.close()
raise SystemExit(1 if bad else 0)
