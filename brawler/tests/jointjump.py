# Motion numbers for Suds: the largest joint angle change per frame (degrees, at the page's own frame rate; also normalised to 60 fps) at each transition: guard -> walk, walk -> guard, turn round, plus the slide of the standing foot per step (cm).   py -3 brawler/tests/jointjump.py [local|url]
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
REC = """() => { window.__rec = []; window.__recOn = true; const V = __suds.view, g = __suds.g; const T = V.clothV[0].constructor; const fv = new T(), prev = {}; let last = performance.now();
  const tick = (now) => { if (!window.__recOn) return; const f = g.players[0], pup = V.puppets.get(f.id); if (pup) { const B = pup.actor.bones, dt = (now - last) / 1000; last = now; let worst = 0, wb = '', worstA = 0;
      for (const [n, b] of Object.entries(B)) { const q = b.quaternion; const p = prev[n]; if (p) { const d = Math.abs(p[0] * q.x + p[1] * q.y + p[2] * q.z + p[3] * q.w); const ang = 2 * Math.acos(Math.min(1, d)) * 180 / Math.PI; if (ang > worst) { worst = ang; wb = n; } if (/Arm/.test(n) && ang > worstA) worstA = ang; } prev[n] = [q.x, q.y, q.z, q.w]; }
      const feet = ['LeftFoot', 'RightFoot'].map((n) => { B[n].getWorldPosition(fv); return [fv.x, fv.y, fv.z]; });
      const hq = new (pup.root.quaternion.constructor)(); B.Hips.getWorldQuaternion(hq); const fw = new T3(0, 0, 1).applyQuaternion(hq); window.__rec.push({hipYaw: Math.atan2(fw.x, fw.z) * 180 / Math.PI, t: now, dt, worst, worstA, wb, state: f.state, vx: f.vx, x: f.x, yaw: pup.root.rotation.y, feet}); }
    requestAnimationFrame(tick); }; requestAnimationFrame(tick); }"""
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); page = b.new_page(viewport={'width': 844, 'height': 390}); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(BASE + '?autostart=story&intro=0&cloth=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    page.evaluate("() => { const g = __suds.g; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.players[0].hp = 1e5; g.players[0].x = 6; }"); page.wait_for_timeout(800)
    kb = page.keyboard
    def run_scn(name, fn):
        page.evaluate(REC); fn(); page.evaluate("() => { window.__recOn = false; }"); rec = page.evaluate("() => window.__rec")
        n = len(rec); fps = 1000 * n / max(1, rec[-1]['t'] - rec[0]['t']); mx = max(rec[1:], key=lambda r: r['worst'] * (1 / 60) / max(r['dt'], 1e-3) if r['dt'] > 0 else 0) if n > 2 else rec[0]
        norm = [r['worst'] * (1 / 60) / r['dt'] for r in rec[1:] if r['dt'] > 1e-3]   # degrees per 1/60 s
        big = [(i, round(r['worst'], 1), r['wb'], r['state'], round(r['vx'], 2)) for i, r in enumerate(rec) if i and r['worst'] > 12]
        print(f'  frames over 12 deg ({len(big)}): {big[:8]}', flush=True)
        hy = [r['hipYaw'] for r in rec]; sw = 0
        for i in range(len(rec)):
            for j in range(i + 1, len(rec)):
                if rec[j]['t'] - rec[i]['t'] > 55: break
                d = (hy[j] - hy[i] + 180) % 360 - 180; sw = max(sw, abs(d))
        print(f'  body (hips) turns at most {sw:.0f} degrees within 55 ms', flush=True)
        na = [r['worstA'] * (1 / 60) / r['dt'] for r in rec[1:] if r['dt'] > 1e-3]
        print(f'  ARMS: largest arm/forearm change per frame (60 fps normalised) {max(na):.1f} deg', flush=True)
        print(f'{name}: {n} frames at {fps:.0f} fps; largest joint change per frame {max(r["worst"] for r in rec[1:]):.1f} deg ({mx["wb"]}), normalised to 60 fps {max(norm):.1f} deg; ' + ('' if max(norm) <= 12 else 'OVER 12'), flush=True); return rec
    def walk_start(): page.wait_for_timeout(700); kb.down('KeyD'); page.wait_for_timeout(1400)
    r1 = run_scn('guard -> walk (right)', walk_start)
    def walk_stop(): kb.up('KeyD'); page.wait_for_timeout(900)
    run_scn('walk -> guard', walk_stop)
    def turn():
        kb.down('KeyD'); page.wait_for_timeout(900); kb.up('KeyD'); kb.down('KeyA'); page.wait_for_timeout(900); kb.up('KeyA'); page.wait_for_timeout(500)
    r3 = run_scn('walk right then turn round to the left', turn)
    # the standing foot: while a foot is on the floor (y < 0.07 m) for steady walking, how far does it move per step (cm)
    def steady(): kb.down('KeyD'); page.wait_for_timeout(2600); kb.up('KeyD')
    r4 = run_scn('steady walk', steady)
    slide = []
    for fi in (0, 1):
        ys = [r['feet'][fi][1] for r in r4[40:]]; lo = min(ys); run = []
        for r in r4[40:] + [None]:
            if r is not None and r['feet'][fi][1] < lo + 0.04: run.append(r['feet'][fi])
            else:
                if len(run) > 4: slide.append(100 * (max(p_[0] for p_ in run) - min(p_[0] for p_ in run)))
                run = []
    print('foot slide per step while planted (cm): ' + (', '.join(f'{s:.1f}' for s in slide[:12]) if slide else 'no planted steps found') + (f'; worst {max(slide):.1f}' if slide else ''), flush=True)
    print('page errors', errs[:2]); b.close()
