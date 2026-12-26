# Where does the forearm pop (70-90 deg in one frame) in the walk come from? Logs the elbow angle per frame and what drives the actor.   py -3 brawler/tests/armpop.py [local|url]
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
REC = """() => { window.__ap = []; window.__apOn = true; const prev = {}; const V = __suds.view, g = __suds.g; const tick = () => { if (!window.__apOn) return; const f = g.players[0], pup = V.puppets.get(f.id);
  if (pup) { const B = pup.actor.bones, a = pup.actor, el = (n) => { const q = B[n].quaternion; return +(2 * Math.acos(Math.min(1, Math.abs(q.w))) * 180 / Math.PI).toFixed(1); };
    const dl = (n) => { const q = B[n].quaternion, p = prev[n]; let d = 0; if (p) d = 2 * Math.acos(Math.min(1, Math.abs(p[0] * q.x + p[1] * q.y + p[2] * q.z + p[3] * q.w))) * 180 / Math.PI; prev[n] = [q.x, q.y, q.z, q.w]; return +d.toFixed(1); };
    const dd = {dL: dl('LeftForeArm'), dR: dl('RightForeArm'), dLA: dl('LeftArm'), dRA: dl('RightArm'), dH: dl('Hips'), dLL: dl('LeftUpLeg')};
    window.__ap.push({...dd, sm: pup.sm && pup.sm.state, ph: pup.sm && +(pup.sm.phase || 0).toFixed(3), lay: !!a.layered, pl: !!pup.layer, pg: !!pup.guard, st: a.state, L: el('LeftForeArm'), R: el('RightForeArm'), LA: el('LeftArm'), RA: el('RightArm'), face: f.face, vx: +f.vx.toFixed(2)}); }
  requestAnimationFrame(tick); }; requestAnimationFrame(tick); }"""
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); page = b.new_page(viewport={'width': 844, 'height': 390}); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(BASE + '?autostart=story&intro=0&cloth=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    page.evaluate("() => { const g = __suds.g; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.players[0].hp = 1e5; g.players[0].x = 6; }"); page.wait_for_timeout(800)
    page.evaluate(REC); page.wait_for_timeout(600); page.keyboard.down('KeyD'); page.wait_for_timeout(2600); page.evaluate("() => { window.__apOn = false; }"); page.keyboard.up('KeyD')
    rec = page.evaluate("() => window.__ap")
    for i, r in enumerate(rec):
        if i and max(r['dL'], r['dR'], r['dLA'], r['dRA']) > 25:
            print('POP at', i, json.dumps(rec[max(0, i - 2):i + 2]), flush=True)
    print('first frames', json.dumps(rec[:3])); print('elbow L series', [r['L'] for r in rec[:60]]); print('phase series', [r['ph'] for r in rec[:60]]); print('page errors', errs[:2]); b.close()
