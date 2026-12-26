import sys, os, http.server, functools, socket, threading, json
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start(); BASE = f'http://127.0.0.1:{PORT}/brawler/'
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); page = b.new_page(viewport={'width': 844, 'height': 390})
    page.goto(BASE + '?autostart=story&intro=0&cloth=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    page.evaluate("() => { const g = __suds.g; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; const p = g.players[0]; p.hp = 1e5; p.x = 12; p.z = 2; p.hold = {kind: 'pipe', hp: 8}; }"); page.wait_for_timeout(1500)
    print(json.dumps(page.evaluate("""() => { const V = __suds.view, f = __suds.g.players[0], pu = V.puppets.get(f.id), h = pu.actor.bones.RightHand, m = V.objs.get('hold' + f.id), T3 = V.clothV[0].constructor, w = (o) => new T3().setFromMatrixPosition(o.matrixWorld).toArray().map((v) => +v.toFixed(3));
      const gr = pu.grips && pu.grips.pipe; const fing = pu.actor.fingers.filter((q) => /RightHand/.test(q.o.name)).map((q) => [q.o.name, q.o.position.toArray().map((v) => +v.toFixed(3)), q.o.parent.name]);
      return {handW: w(h), handParent: h.parent.name, weaponW: m && w(m), weaponParent: m && m.parent && m.parent.name, k: gr && gr.k, pos: gr && gr.pos.toArray(), palm: gr && gr.palm.toArray(), a: gr && gr.a.toArray(), rootScale: pu.root.scale.x, handScaleW: h.matrixWorld.getMaxScaleOnAxis(), fing, leftW: w(pu.actor.bones.LeftHand), foreW: w(pu.actor.bones.RightForeArm)}; }"""), indent=0)); b.close()
