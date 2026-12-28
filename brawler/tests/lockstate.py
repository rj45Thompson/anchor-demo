import sys, os, http.server, functools, socket, threading, json
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start(); BASE = f'http://127.0.0.1:{PORT}/brawler/'
JS = """async ([kind, speed]) => { const g = __suds.g, C = __suds.core, V = __suds.view, p = g.players[0]; g.fighters.filter((f) => f.team === 1).forEach((f) => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.fighters = [p]; p.hp = 1e5; p.x = 4; p.z = 2.2;
  const f = C.spawnForTest(g, kind, 8, 2.2); f.hp = f.max = 1e6; let last = performance.now(), n = 0, lock = 0, turn = 0, clip = {}, hip = [];
  for (let i = 0; i < 90; i++) { await new Promise((r) => requestAnimationFrame(r)); const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; f.think = 9; f.state = 'walk'; f.vx = speed; f.vz = 0; f.face = 1; f.x += speed * dt; f.t = 0; const pu = V.puppets.get(f.id); n++; if (pu.actor.footLock) lock++; turn = Math.max(turn, pu.turnD || 0); clip[pu.clip] = (clip[pu.clip] || 0) + 1; }
  const pu = V.puppets.get(f.id), B = pu.actor.bones, v = V.clothV[0].clone(); B.Hips.getWorldPosition(v); const hy = v.y; B.LeftFoot.getWorldPosition(v); return {n, lock, turnMax: +turn.toFixed(2), clip, hipsY: +hy.toFixed(2), footY: +v.y.toFixed(3), scale: +pu.root.scale.x.toFixed(3), size: pu.actor.size}; }"""
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); page = b.new_page(viewport={'width': 844, 'height': 390})
    page.goto(BASE + '?autostart=story&intro=0&cloth=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1200)
    for kind, sp in (('pigeon', 3.3), ('baker', 2.5), ('karate', 4.0), ('presser', 3.6)): print(kind, json.dumps(page.evaluate(JS, [kind, sp])), flush=True)
    b.close()
