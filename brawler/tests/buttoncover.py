# B84: sideways on a phone, how often does an ATTACKING foe's box lie more than half under a touch button (or the stick)? Goal: under 3 % of the attack frames.   py -3 brawler/tests/buttoncover.py <label> [local|url]
import sys, os, http.server, functools, socket, threading, json
from playwright.sync_api import sync_playwright
LABEL = sys.argv[1]; BASE = sys.argv[2] if len(sys.argv) > 2 else 'local'
if BASE == 'local':
    ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
    class Q(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
        def log_message(self, *a): pass
    with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
    threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start(); BASE = f'http://127.0.0.1:{PORT}/brawler/'
JS = """async () => { const g = __suds.g, C = __suds.core, V = __suds.view, p = g.players[0]; g.fighters.filter((f) => f.team === 1).forEach((f) => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.fighters = [p]; p.hp = 1e9; p.x = 22; p.z = 2.2; p.face = 1; p.hold = null;
  const kinds = ['pigeon', 'baker', 'karate', 'presser'], foes = kinds.map((k, i) => { const f = C.spawnForTest(g, k, 22 + (i % 2 ? 7 : -7) + i, 1.0 + i * 0.6); f.hp = f.max = 1e9; return f; });
  const rects = () => [...document.querySelectorAll('#pads .pad, #strikes .plate, #strikes [data-move], #stick, #stickZone .knob')].filter((e) => e.offsetParent !== null).map((e) => e.getBoundingClientRect()).filter((r) => r.width > 8);
  let R = rects(), att = 0, covered = 0, all = 0, allcov = 0, t0 = performance.now(), nf = 0; const ex = [];
  while (performance.now() - t0 < 50000) { await new Promise((r) => requestAnimationFrame(r)); if (nf++ % 120 === 0) R = rects();
    let near = null, bd = 1e9; for (const f of foes) { if (f.state === 'ko') { f.state = 'idle'; f.hp = f.max; } const d = Math.abs(f.x - p.x); if (d < bd) { bd = d; near = f; } } if (near && bd > 1.4) { p.x += Math.sign(near.x - p.x) * 0.035; p.face = Math.sign(near.x - p.x) || 1; } else if (near && p.state === 'idle' && Math.floor(performance.now() / 900) % 2 === 0) __suds.press('LP');
    for (const f of foes) { const a = V.screen(f.x - 0.45, 0, f.z), b = V.screen(f.x + 0.45, 1.9, f.z), box = {l: Math.min(a.x, b.x), r: Math.max(a.x, b.x), t: Math.min(a.y, b.y), b: Math.max(a.y, b.y)}, area = (box.r - box.l) * (box.b - box.t); if (area < 1) continue;
      let cov = 0; for (const r of R) { const w = Math.max(0, Math.min(box.r, r.right) - Math.max(box.l, r.left)), h = Math.max(0, Math.min(box.b, r.bottom) - Math.max(box.t, r.top)); cov += w * h; } const bad = cov / area > 0.5;
      if (f.state === 'attack') { att++; if (bad) { covered++; if (ex.length < 3) ex.push([f.kind, Math.round(box.l), Math.round(box.t), Math.round(Math.abs(f.x - p.x) * 10) / 10]); } } all++; if (bad) allcov++; } }
  return {att, covered, all, allcov, ex}; }"""
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); ctx = b.new_context(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True); page = ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(BASE + '?autostart=story&intro=0&cloth=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(2500)
    r = page.evaluate(JS); share = 100 * r['covered'] / max(1, r['att']); print(f"{LABEL}: attack frames {r['att']}, more than half under a button {r['covered']} = {share:.1f} %; all foe frames {r['all']}, covered {r['allcov']} = {100 * r['allcov'] / max(1, r['all']):.1f} %; examples {r['ex']}; errors {errs[:1]}", flush=True); b.close()
sys.exit(0 if share < 3 else 1)
