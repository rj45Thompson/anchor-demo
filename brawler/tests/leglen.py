# Hip-to-ankle length of every body in world metres (standing guard), against the root scale: does the root scale predict the stride?   py -3 brawler/tests/leglen.py [local|url]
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
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); page = b.new_page(viewport={'width': 844, 'height': 390})
    page.goto(BASE + '?autostart=story&intro=0&cloth=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1200)
    r = page.evaluate("""async () => { const g = __suds.g, C = __suds.core, V = __suds.view, p = g.players[0]; g.fighters.filter((f) => f.team === 1).forEach((f) => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.fighters = [p]; p.x = 6; p.z = 2.2; const fs = {hero: p};
      for (const [i, k] of ['pigeon', 'baker', 'karate', 'presser'].entries()) { const f = C.spawnForTest(g, k, 14 + i * 2, 2.2); f.hp = f.max = 1e9; f.frozen = true; fs[k] = f; }
      await new Promise((r) => setTimeout(r, 1500)); const out = {}, v1 = V.clothV[0].clone(), v2 = V.clothV[0].clone();
      for (const [k, f] of Object.entries(fs)) { const pu = V.puppets.get(f.id), B = pu.actor.bones; pu.root.updateMatrixWorld(true); const side = (n) => { B[n].getWorldPosition(v1); const hx = B.Hips.getWorldPosition(v2).clone(); return Math.hypot(v1.x - hx.x, v1.y - hx.y, v1.z - hx.z); };
        out[k] = {legL: +((side('LeftFoot') + side('RightFoot')) / 2).toFixed(3), rootScale: +pu.root.scale.x.toFixed(3), actorSize: +pu.actor.size.toFixed(3)}; }
      return out; }""")
    for k, v in r.items(): print(k, v, 'leg / hero leg %.3f' % (v['legL'] / r['hero']['legL']), 'root scale / hero %.3f' % (v['rootScale'] / r['hero']['rootScale']))
    b.close()
