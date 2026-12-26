# Cloth numbers: in how many frames does a tail point lie in FRONT of the head plane (over cheek or throat)? Idle, punches, kicks, turning, running.   py -3 brawler/tests/clothnum.py [local|url]
import sys, os, http.server, functools, socket, threading, json
from playwright.sync_api import sync_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'local'
if BASE == 'local':
    ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
    class Q(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
        def log_message(self, *a): pass
    with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
    threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start(); BASE = f'http://127.0.0.1:{PORT}/brawler/'
SAMPLER = """() => { window.__cn = {n: 0, bad: 0, worst: 0, turnBad: 0}; const V = __suds.view, g = __suds.g; let lastFace = g.players[0].face, turnT = 0; const T = V.cloth.state;
  const tick = () => { const f = g.players[0], pup = V.puppets.get(f.id); if (pup && V.cloth.on) { const h = pup.actor.bones.Head.getWorldPosition(new f.constructor.prototype.constructor.constructor('return this')().THREE ? undefined : undefined) } requestAnimationFrame(tick); }; }"""
JS = """() => { window.__cn = {n: 0, bad: 0, worst: 0}; window.__cnOn = true; const V = __suds.view, g = __suds.g; let lastFace = g.players[0].face, turnT = 0;
  const hv = V.clothV[0];
  const tick = () => { if (!window.__cnOn) return; const f = g.players[0], pup = V.puppets.get(f.id);
    if (pup && V.cloth.on) { pup.actor.bones.Head.getWorldPosition(hv); if (f.face !== lastFace) { lastFace = f.face; turnT = 0.3; } turnT = Math.max(0, turnT - 1 / 60);
      let worst = 0; for (const k of [f.id + ':0', f.id + ':1']) { const st = V.cloth.state.get(k); if (!st) continue; for (let i = 1; i <= 6; i++) worst = Math.max(worst, (st.p[i * 3] - hv.x) * f.face); }
      if (turnT === 0) { window.__cn.n++; if (worst > 0.03) window.__cn.bad++; window.__cn.worst = Math.max(window.__cn.worst, worst); } }
    requestAnimationFrame(tick); }; requestAnimationFrame(tick); }"""
ok = True
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); page = b.new_page(viewport={'width': 844, 'height': 390}); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(BASE + '?autostart=story&intro=0&cloth=1'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    page.evaluate("() => { const g = __suds.g; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.players[0].hp = 1e5; __suds.view.cloth.force = true; }")
    def scenario(name, fn, secs):
        page.evaluate(JS); fn(); page.wait_for_timeout(int(secs * 1000)); page.evaluate("() => { window.__cnOn = false; }"); r = page.evaluate("() => window.__cn"); frac = 1 - r['bad'] / max(1, r['n']); good = frac >= 0.95 and r['n'] > 30
        global ok; ok = ok and good; print(('ok   ' if good else 'FAIL ') + f"{name}: {frac * 100:.1f}% of {r['n']} frames with no tail point in front of the head plane (worst {r['worst']:.3f} m in front)", flush=True)
    kb = page.keyboard
    scenario('idle', lambda: None, 3)
    def punches():
        for _ in range(6): kb.press('KeyJ'); page.wait_for_timeout(380)
    scenario('punches', punches, 3)
    def kicks():
        for _ in range(5): kb.press('KeyK'); page.wait_for_timeout(500)
    scenario('kicks', kicks, 3)
    def turns():
        for k in ('KeyD', 'KeyA', 'KeyD', 'KeyA'): kb.down(k); page.wait_for_timeout(500); kb.up(k); page.wait_for_timeout(250)
    scenario('turning (0.3 s after each turn not counted)', turns, 3.6)
    def run():
        kb.down('KeyD'); page.wait_for_timeout(1500); kb.up('KeyD')
    scenario('running right then stopping', run, 2.2)
    print('page errors', errs[:2]); b.close()
sys.exit(0 if ok and not errs else 1)
