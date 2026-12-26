# Press to first visible movement: milliseconds from the press (__suds.press) to the first frame where a bone of the striking limb turns more than 4 degrees between frames, for the six buttons. Goal: under 50 ms.   py -3 brawler/tests/startup.py [local|url]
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
JS = """async (tag) => { const V = __suds.view, g = __suds.g, f = g.players[0]; const B = V.puppets.get(f.id).actor.bones, names = Object.keys(B), prev = {}; let t0 = performance.now(), res = null;
  await new Promise((r) => setTimeout(r, 900)); for (const n of names) prev[n] = B[n].quaternion.clone(); __suds.press(tag); t0 = performance.now();
  for (let i = 0; i < 40 && res === null; i++) { await new Promise((r) => requestAnimationFrame(r)); let worst = 0, wb = ''; for (const n of names) { const q = B[n].quaternion, p = prev[n]; const d = 2 * Math.acos(Math.min(1, Math.abs(p.x * q.x + p.y * q.y + p.z * q.z + p.w * q.w))) * 180 / Math.PI; if (d > worst) { worst = d; wb = n; } prev[n].copy(q); } if (worst > 4 && /Arm|Hand|UpLeg|Leg|Foot|Spine|Hips/.test(wb) && f.state === 'attack') res = [performance.now() - t0, wb, worst]; }
  return res; }"""
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); page = b.new_page(viewport={'width': 844, 'height': 390})
    page.goto(BASE + '?autostart=story&intro=0&cloth=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    page.evaluate("() => { const g = __suds.g; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.players[0].hp = 1e5; }")
    for tag in ('LP', 'MP', 'HP', 'LK', 'MK', 'HK'):
        out = []
        for _ in range(3): out.append(page.evaluate(JS, tag)); page.wait_for_timeout(1300)
        print(tag, [None if o is None else f'{o[0]:.0f} ms ({o[1]})' for o in out], flush=True)
    b.close()
