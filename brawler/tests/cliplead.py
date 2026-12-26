# How long does each strike clip stand still before the body moves (first frame where any bone is 8 degrees away from frame 0), against the moment of contact?   py -3 brawler/tests/cliplead.py [local|url]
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
    page.goto(BASE + '?autostart=story&intro=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(800)
    r = page.evaluate("""() => { const L = __suds.view.clips, out = {}; for (const name of ['jab', 'cross', 'hook_left', 'hook_right', 'uppercut_right', 'uppercut_left', 'body_cross', 'kick_front', 'kick_roundhouse', 'kick_left', 'kick_head', 'kick_push', 'overhand']) { const c = L[name]; if (!c) { out[name] = null; continue; } const F = c.frames, P = c.pose, POSE = P.length / F, N = (POSE - 3) / 4; let first = -1;
        for (let i = 1; i < F && first < 0; i++) { let worst = 0; for (let j = 0; j < N; j++) { const a = 3 + j * 4; const d = Math.abs(P[i * POSE + a] * P[a] + P[i * POSE + a + 1] * P[a + 1] + P[i * POSE + a + 2] * P[a + 2] + P[i * POSE + a + 3] * P[a + 3]); worst = Math.max(worst, 2 * Math.acos(Math.min(1, d)) * 180 / Math.PI); } if (worst > 8) first = i; }
        out[name] = {fps: c.fps, frames: F, contact: c.contact, lead: first < 0 ? null : +(first / c.fps).toFixed(3)}; } return out; }""")
    for k, v in r.items(): print(k, json.dumps(v))
    b.close()
