# Do the foes' (and Suds') arms really swing on the run? Range of the upper-arm and elbow angle over two strides, with the arm limiter on and off.   py -3 brawler/tests/armswing.py [local|url]
import sys, os, http.server, functools, socket, threading
from playwright.sync_api import sync_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'local'
if BASE == 'local':
    ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
    class Q(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
        def log_message(self, *a): pass
    with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
    threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start(); BASE = f'http://127.0.0.1:{PORT}/brawler/'
JS = """async ([kind]) => { const g = __suds.g, C = __suds.core, V = __suds.view, p = g.players[0]; g.fighters.filter((f) => f.team === 1).forEach((f) => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.fighters = [p]; p.hp = 1e5; p.x = 6; p.z = 2.2; let f = p;
  if (kind !== 'hero') { f = C.spawnForTest(g, kind, 30, 2.2); f.hp = f.max = 1e6; f.think = 0; f.state = 'walk'; }
  const out = {L: [], R: [], LA: [], RA: []}; const q0 = {}; await new Promise((r) => setTimeout(r, 300));
  for (let i = 0; i < 100; i++) { if (kind === 'hero') { g.players[0].face = 1; } await new Promise((r) => requestAnimationFrame(r)); if (kind !== 'hero') { f.state = 'walk'; f.vx = 3.6; f.x += 0.06; f.face = 1; } const B = V.puppets.get(f.id).actor.bones; for (const [k, n] of [['L', 'LeftForeArm'], ['R', 'RightForeArm'], ['LA', 'LeftArm'], ['RA', 'RightArm']]) { const q = B[n].quaternion; if (!q0[n]) q0[n] = q.clone(); out[k].push(2 * Math.acos(Math.min(1, Math.abs(q0[n].dot(q)))) * 180 / Math.PI); } }
  const rng = (a) => +(Math.max(...a) - Math.min(...a)).toFixed(0); return {foreL: rng(out.L), foreR: rng(out.R), armL: rng(out.LA), armR: rng(out.RA)}; }"""
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome')
    for nocalm in (False, True):
        page = b.new_page(viewport={'width': 844, 'height': 390})
        if nocalm: page.add_init_script("globalThis.__NOCALM = true;")
        page.goto(BASE + '?autostart=story&intro=0&cloth=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1200)
        for kind in ('pigeon', 'baker', 'presser'):
            print(('limiter OFF' if nocalm else 'limiter ON '), kind, page.evaluate(JS, [kind]), flush=True)
        page.close()
    b.close()
