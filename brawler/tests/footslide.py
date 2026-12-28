# Foot slide of each foe kind and Suds on a steady run: while a foot is on the floor (within 4 cm of its lowest height) how far it moves along x per step (cm).   py -3 brawler/tests/footslide.py [local|url]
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
JS = """async ([kind, speed]) => { const g = __suds.g, C = __suds.core, V = __suds.view, p = g.players[0]; g.fighters.filter((f) => f.team === 1).forEach((f) => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.fighters = [p]; p.hp = 1e5; p.x = 4; p.z = 2.2; let f = p;
  if (kind !== 'hero') { f = C.spawnForTest(g, kind, 8, 2.2); f.hp = f.max = 1e6; }
  const fv = V.clothV[0].clone(), rec = []; let last = performance.now();
  for (let i = 0; i < 150; i++) { await new Promise((r) => requestAnimationFrame(r)); const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; if (kind !== 'hero') { f.think = 9; f.state = 'walk'; f.vx = speed; f.vz = 0; f.face = 1; f.x += speed * dt; f.t = 0; } else { f.vx = speed; }
    const B = V.puppets.get(f.id).actor.bones; const feet = ['LeftFoot', 'RightFoot'].map((n) => { B[n].getWorldPosition(fv); return [fv.x, fv.y]; }); rec.push({feet, x: f.x, t: now}); }
  return rec; }"""
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); page = b.new_page(viewport={'width': 844, 'height': 390})
    page.goto(BASE + '?autostart=story&intro=0&cloth=0' + os.environ.get('XQ', '')); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1200)
    for kind, speed in (('pigeon', 3.3), ('baker', 2.5), ('karate', 4.0), ('presser', 3.6)):
        rec = page.evaluate(JS, [kind, speed]); slides = []
        for fi in (0, 1):   # a foot counts when it is DOWN (within 4 cm of its lowest height) and slow over the ground (under 1.2 m/s) for at least 3 frames: the gliding sole is not counted
            ys = [r['feet'][fi][1] for r in rec[30:]]; lo = min(ys); run = []
            for i in range(31, len(rec) + 1):
                ok = False
                if i < len(rec):
                    r0, r1 = rec[i - 1], rec[i]; dtm = max(1e-3, (r1['t'] - r0['t']) / 1000.0); v = abs(r1['feet'][fi][0] - r0['feet'][fi][0]) / dtm; ok = r1['feet'][fi][1] < lo + 0.04 and v < 1.2
                if ok: run.append(rec[i]['feet'][fi][0])
                else:
                    if len(run) >= 3: slides.append(100 * (max(run) - min(run)))
                    run = []
        ysr = [r['feet'][0][1] for r in rec[30:]]; print(f'   {kind} left foot height: min {min(ysr):.3f} max {max(ysr):.3f} m; frames within 4 cm of min: {sum(1 for y in ysr if y < min(ysr) + 0.04)} of {len(ysr)}', flush=True)
        print(f'{kind:8s} speed {speed}: foot travel while planted per step (cm): ' + (', '.join(f'{s:.1f}' for s in slides[:10]) + f'; worst {max(slides):.1f}' if slides else 'no planted steps found'), flush=True)
    b.close()
