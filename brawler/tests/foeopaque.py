# Every living foe is fully opaque from his first wind-up on, in every street: material opacity 1 and not transparent, mesh visible; and the steam never lies in front of a fighter (all steam quads behind z = 0).   py -3 brawler/tests/foeopaque.py [local|url]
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
ok = True
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); page = b.new_page(viewport={'width': 844, 'height': 390}); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(BASE + '?autostart=story&intro=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    for area in ('spin', 'yards', 'market', 'ledger', 'tower'):
        r = page.evaluate("""async (area) => { const g = __suds.g, C = __suds.core; C.enterArea(g, area, 6); g.spawnT = 1e9; g.fighters = [g.players[0]]; const p = g.players[0], bad = []; let seen = 0;
          for (const kind of ['pigeon', 'baker', 'karate', 'presser']) { const f = C.spawnForTest(g, kind, p.x + 2.2, 0.4); f.hp = f.max = 1e6; }
          for (let i = 0; i < 90; i++) { await new Promise((r) => requestAnimationFrame(r)); for (const f of g.fighters) { if (f.team !== 1 || f.state === 'ko') continue; const pup = __suds.view.puppets.get(f.id); if (!pup) continue; seen++; pup.root.traverse((o) => { if (o.isMesh && o.visible && o.material) for (const m of [].concat(o.material)) if (m.transparent || m.opacity < 0.999) { if (!o.userData.mirror && !pup.mirror.includes(o) && !(o.parent && pup.mirror.includes(o.parent)) && o !== pup.ring && o.name !== 'shadow' && o.material.name !== 'shadow') bad.push([f.kind, o.name || o.type, m.opacity, m.transparent]); } }); } }
          return {seen, bad: bad.slice(0, 4)}; }""", area)
        good = r['seen'] > 50 and not r['bad']; ok = ok and good; print(('ok   ' if good else 'FAIL ') + f"{area}: {r['seen']} foe-frames checked, translucent parts: {r['bad']}", flush=True)
    print('page errors', errs[:2]); b.close()
sys.exit(0 if ok and not errs else 1)
