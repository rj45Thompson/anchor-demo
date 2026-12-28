# Guard sweep: 60 s of play with the four kinds; every frame a foe within 4 m of Suds is NOT hit, down, getting up, KO, held or mid-blow (state idle, walk or block) is checked: drawn facing error over 45 degrees, or both hands under the chest = a bad frame. 0 allowed.   py -3 brawler/tests/guardsweep.py [local|url]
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
JS = """async () => { const g = __suds.g, C = __suds.core, V = __suds.view, p = g.players[0]; g.fighters.filter((f) => f.team === 1).forEach((f) => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.fighters = [p]; p.hp = 1e9; p.x = 22; p.z = 2.2; p.face = 1; p.hold = null;
  const kinds = ['pigeon', 'baker', 'karate', 'presser'], foes = kinds.map((k, i) => { const f = C.spawnForTest(g, k, 22 + (i % 2 ? 6 : -6) + i, 1.2 + i * 0.5); f.hp = f.max = 1e9; return f; });
  const tally = {}, T = V.clothV[0].constructor, v1 = new T(), v2 = new T(), v3 = new T(); const t0 = performance.now(); let last = t0, n = 0, bt = 0;
  while (performance.now() - t0 < 60000) { await new Promise((r) => requestAnimationFrame(r)); const now = performance.now(); last = now;
    // the hero: walk to the nearest foe and strike now and then
    let near = null, bd = 1e9; for (const f of foes) { if (f.state === 'ko') continue; const d = Math.abs(f.x - p.x); if (d < bd) { bd = d; near = f; } } if (near && bd > 1.4) { p.x += Math.sign(near.x - p.x) * 0.04; p.face = Math.sign(near.x - p.x) || 1; } else if (near && Math.floor(now / 700) % 2 === 0 && p.state === 'idle') __suds.press(['LP', 'MP', 'LK'][Math.floor(now / 1400) % 3]);
    for (const f of foes) { if (f.state === 'ko') f.state = 'idle', f.hp = f.max; if (Math.abs(f.x - p.x) > 4 || !['idle', 'walk', 'block'].includes(f.state)) continue; const pu = V.puppets.get(f.id); if (!pu) continue; const B = pu.actor.bones; const k = (tally[f.kind] ||= {n: 0, face: 0, hands: 0, by: {}}); k.n++; const key = f.state + '/' + (pu.clip || '-') + (f.guardUp ? '/up' : '') + (f.boxing ? '/box' : ''); const bk = (k.by[key] ||= {n: 0, face: 0, hands: 0}); bk.n++;
      if ((pu.yawErr || 0) > 0.785) { k.face++; bk.face++; } B.RightHand.getWorldPosition(v1); B.LeftHand.getWorldPosition(v2); B.Spine2.getWorldPosition(v3); if (v1.y < v3.y && v2.y < v3.y) { k.hands++; bk.hands++; } } }
  return tally; }"""
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); page = b.new_page(viewport={'width': 844, 'height': 390}); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(BASE + '?autostart=story&intro=0&cloth=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    t = page.evaluate(JS); bad = 0
    for k, v in t.items(): print(f'{k:8s} frames within 4 m {v["n"]:5d}: facing error over 45 deg {v["face"]:4d}, both hands under the chest {v["hands"]:4d}', flush=True); bad += v['face'] + v['hands']; print('      by state/clip:', {k2: (b2['n'], b2['face'], b2['hands']) for k2, b2 in sorted(v['by'].items(), key=lambda kv: -(kv[1]['face'] + kv[1]['hands']))[:6]}, flush=True)
    print(('ok   0 bad frames' if bad == 0 else f'FAIL {bad} bad frames'), 'errors', errs[:1]); b.close()
sys.exit(0 if bad == 0 else 1)
