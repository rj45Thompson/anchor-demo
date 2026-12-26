# Grip numbers: distance from the palm centre to the weapon's axis in every frame of rest, walk, swing, hit and flinch (goal: under 1.5 cm), for one weapon kind.   py -3 brawler/tests/weapongrip.py <kind> [local|url]
import sys, os, http.server, functools, socket, threading, json
from playwright.sync_api import sync_playwright
KIND = sys.argv[1]; BASE = sys.argv[2] if len(sys.argv) > 2 else 'local'
if BASE == 'local':
    ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
    class Q(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
        def log_message(self, *a): pass
    with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
    threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start(); BASE = f'http://127.0.0.1:{PORT}/brawler/'
REC = """(kind) => { window.__gr = []; window.__grOn = true; const V = __suds.view, g = __suds.g, v = V.clothV, T3 = v[0].constructor; const a = new T3(), d = new T3(), o = new T3(), pm = new T3();
  const tick = () => { if (!window.__grOn) return; const f = g.players[0], pup = V.puppets.get(f.id), m = V.objs.get('hold' + f.id);
    if (pup && m && pup.grips && pup.grips[kind] && m.parent === pup.actor.bones.RightHand) { const hand = pup.actor.bones.RightHand; hand.updateWorldMatrix(true, false); m.updateWorldMatrix(true, false);
      const mid = pup.actor.fingers.find((q) => /RightHandMiddle1$/.test(q.o.name)).o; mid.updateWorldMatrix(true, false); pm.setFromMatrixPosition(hand.matrixWorld); const mw = new T3().setFromMatrixPosition(mid.matrixWorld); pm.add(mw).multiplyScalar(0.5);   // palm centre from the bones themselves (hand and the first joint of the middle finger), not from my own socket o.setFromMatrixPosition(m.matrixWorld); d.set(0, 1, 0).transformDirection(m.matrixWorld);
      a.copy(pm).sub(o); const t = a.dot(d); a.addScaledVector(d, -t); window.__gr.push({dist: a.length(), state: f.state, along: t}); }
    requestAnimationFrame(tick); }; requestAnimationFrame(tick); }"""
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); page = b.new_page(viewport={'width': 844, 'height': 390}); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(BASE + '?autostart=story&intro=0&cloth=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    page.evaluate("([k]) => { const g = __suds.g, C = __suds.core; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; const p = g.players[0]; p.hp = 1e5; p.x = 12; p.z = 2; p.hold = {kind: k, hp: C.OBJECT_KINDS[k].hp}; }", [KIND]); page.wait_for_timeout(700)
    page.evaluate(REC, KIND); kb = page.keyboard; ok = True
    def seg(name, fn):
        page.evaluate("() => { window.__gr.length = 0; }"); fn(); r = page.evaluate("() => window.__gr")
        global ok; mx = max((x['dist'] for x in r), default=9); good = len(r) > 20 and mx < 0.015; ok = ok and good
        print(('ok   ' if good else 'FAIL ') + f'{name}: {len(r)} frames, palm to axis: min {min((x["dist"] for x in r), default=9) * 100:.2f} cm, max {mx * 100:.2f} cm, mean {sum(x["dist"] for x in r) / max(1, len(r)) * 100:.2f} cm', flush=True)
    for face in (1, -1):
        page.evaluate("(fc) => { __suds.g.players[0].face = fc; }", face)
        seg(('right ' if face > 0 else 'left ') + 'rest', lambda: page.wait_for_timeout(1200))
        def walk(): kb.down('KeyD'); page.wait_for_timeout(1200); kb.up('KeyD'); page.wait_for_timeout(300)
        seg(('right ' if face > 0 else 'left ') + 'walk', walk)
        def swings():
            for tag in ('LP', 'HP', 'MP'): page.evaluate("(t) => __suds.press(t)", tag); page.wait_for_timeout(900)
        seg(('right ' if face > 0 else 'left ') + 'swing', swings)
        def hit():
            page.evaluate("() => { const g = __suds.g, C = __suds.core, p = g.players[0]; p.inv = 0; const f = C.spawnForTest(g, 'baker', p.x + 1.1, p.z); f.hp = f.max = 1e6; f.face = -1; C.damage(g, p, 8, 1, 3, false, f); }"); page.wait_for_timeout(1500)
        seg(('right ' if face > 0 else 'left ') + 'hit and flinch', hit)
    print('page errors', errs[:2]); b.close()
import sys as _s; _s.exit(0 if ok and not errs else 1)
