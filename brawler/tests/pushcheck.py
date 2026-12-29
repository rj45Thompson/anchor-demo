# before a push of the facing/freeze/cash fixes: py -3 brawler/tests/pushcheck.py <tree root>   (run through turn.mjs). 1: an EMPTY-CACHE visit through arcade/play.html?g=brawler: no page errors, the game is playable, slow files listed.
# 2: five knockdowns on each side: after each get-up the drawn chest direction, measured from the real bones, is on the side the rules face (within 90 degrees).
import sys, os, http.server, functools, socket, threading, time, json
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', '..'))
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{PORT}'
bad = 0
def check(c, w):
    global bad
    if not c: bad += 1
    print(('ok   ' if c else 'FAIL ') + w, flush=True)
MEASURE = """() => { const S = __suds, g = S.g, p = g.players[0], pu = S.view.puppets.get(p.id), B = pu.actor.bones; pu.root.updateMatrixWorld(true);
  const w = (n) => { const v = B[n].getWorldPosition(new B[n].position.constructor()); return v; };
  const L = w('LeftUpLeg'), R = w('RightUpLeg'), sL = w('LeftArm'), sR = w('RightArm');
  const sx = (R.x - L.x) + (sR.x - sL.x), sz = (R.z - L.z) + (sR.z - sL.z); const m = Math.atan2(sz, -sx);
  const want = p.face > 0 ? 0 : Math.PI; let d = Math.abs(Math.atan2(Math.sin(m - want), Math.cos(m - want)));
  return {face: p.face, state: p.state, drawn: pu.yaw, bones: m, off: d * 180 / Math.PI, rx: pu.root.rotation.x, rz: pu.root.rotation.z}; }"""
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); ctx = b.new_context(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True)   # a new context: empty cache
    page = ctx.new_page(); errs = []; times = []
    page.on('pageerror', lambda e: errs.append(str(e))); page.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    t0 = time.time(); page.on('requestfinished', lambda r: times.append((round(time.time() - t0, 2), r.url.split('/', 3)[-1])))
    page.goto(BASE + '/arcade/play.html?g=brawler&autostart=story'); page.wait_for_timeout(6000)
    fr = [f for f in page.frames if 'brawler' in f.url]
    check(len(fr) >= 1, 'arcade/play.html?g=brawler loads the game frame (' + (fr[0].url.split('/')[-2] if fr else '-') + ')')
    late = sorted([t for t in times if t[0] > 3.0 and ('.js' in t[1] or '.glb' in t[1] or '.json' in t[1])], reverse=True)[:6]
    print('slowest late files:', late)
    check(not errs, 'empty cache through play.html: 0 page errors ' + ' | '.join(errs[:3]))
    page.close()
    page = ctx.new_page(); errs2 = []
    page.on('pageerror', lambda e: errs2.append(str(e))); page.on('console', lambda m: errs2.append(m.text) if m.type == 'error' else None)
    page.goto(BASE + '/brawler/index.html?autostart=story'); page.wait_for_timeout(2500)
    for _ in range(3):
        try: page.tap('text=SKIP', timeout=800)
        except Exception: pass
    page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=120000); page.wait_for_timeout(1500)
    worst = 0; rows = []
    for side in (-1, 1):
        for k in range(5):
            page.evaluate("""([side, k]) => { const S = __suds, g = S.g, C = S.core, p = g.players[0]; p.hp = 1e6; p.inv = 0; g.spawnT = 1e9; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; });
                p.x = 12 + k * 3; p.z = 2 + (k % 3) * 0.6; C.face(p, k % 2 ? 1 : -1, 'test'); C.damage(g, p, 5, side, 5 + k * 1.5, true, null); }""".replace('C.face(p, k % 2 ? 1 : -1, \'test\');', 'p.face = (k % 2 ? 1 : -1);'), [side, k])
            for _ in range(60):
                page.wait_for_timeout(100)
                st = page.evaluate("() => __suds.g.players[0].state")
                if st not in ('down', 'getup', 'hurt'): break
            page.wait_for_timeout(700)
            r = page.evaluate(MEASURE); rows.append(r); worst = max(worst, r['off'])
            print(f"side {side:+d} #{k}: face {r['face']:+d} state {r['state']} chest direction is {r['off']:.0f} degrees off the rules' side, root x={r['rx']:.2f} z={r['rz']:.2f}", flush=True)
    check(worst < 90, f'ten knockdowns, five each side: the drawn chest, measured from the bones, always on the rules\' side (worst {worst:.0f} degrees)')
    check(all(abs(r['rx']) < 1e-6 and abs(r['rz']) < 1e-6 for r in rows), 'the root keeps x and z at 0 (no leftover 180 turn)')
    check(not errs2, 'no page errors in the fight ' + ' | '.join(errs2[:3]))
    b.close()
print('BAD', bad); sys.exit(1 if bad else 0)
