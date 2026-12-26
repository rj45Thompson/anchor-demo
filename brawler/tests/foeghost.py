# Is a foe see-through? The foe is drawn once alone (street hidden, flat dark background) and once in the street; inside his silhouette the two pictures must be the same.
# Reports the share of silhouette pixels that differ by more than 14/255 (a ghost shows the street through him). Several positions along Spin Street, near the back of the lane and the front.   py -3 brawler/tests/foeghost.py <out> [local|url]
import io, sys, os, http.server, functools, socket, threading
import numpy as np
from playwright.sync_api import sync_playwright
from PIL import Image
OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True); BASE = sys.argv[2] if len(sys.argv) > 2 else 'local'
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
    page.goto(BASE + '?autostart=story&intro=0&cloth=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    page.evaluate("() => { const g = __suds.g; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.players[0].hp = 1e5; }")
    for x0, z, kind in ((24, 0.3, 'pigeon'), (24, 1.2, 'pigeon'), (24, 2.6, 'baker'), (13, 0.3, 'pigeon'), (13, 1.8, 'karate')):
        page.evaluate("([x0, z, kind]) => { const g = __suds.g, C = __suds.core, p = g.players[0]; g.fighters = [p]; p.x = x0 - 1.8; p.z = 2.0; p.face = 1; const f = C.spawnForTest(g, kind, x0, z); f.hp = f.max = 1e6; f.frozen = true; f.face = -1; window.__ff = f; window.__ffp = p; }", [x0, z, kind]); page.wait_for_timeout(1500)
        def shot():
            return np.asarray(Image.open(io.BytesIO(page.screenshot())).convert('RGB')).astype(int)
        full = shot()
        page.evaluate("() => { const V = __suds.view; window.__sv = V.area.group.visible; V.area.group.visible = false; V.scene.traverse((o) => { if (o.userData && (o.userData.airFx)) o.visible = false; }); window.__bg = V.scene.background; V.scene.background = new V.cam.constructor.prototype.constructor.constructor('return 0')() ? null : null; }")
        # hide everything that is not a fighter: the street group, all quad batches (steam, fog, rays, glows), the rain, the hero
        page.evaluate("() => { const V = __suds.view, keep = new Set(); const f = window.__ff, pu = V.puppets.get(f.id); pu.root.traverse((o) => keep.add(o)); window.__hid = []; V.scene.children.forEach((c) => { if (c !== pu.root && c.visible && !c.isLight) { window.__hid.push(c); c.visible = false; } }); const hero = V.puppets.get(window.__ffp.id); }")
        alone = shot()
        page.evaluate("() => { window.__hid.forEach((c) => { c.visible = true; }); }")
        bgcolor = alone[2, 2]; mask = (np.abs(alone - bgcolor).sum(axis=2) > 30)
        diff = (np.abs(full - alone).max(axis=2) > 14) & mask; share = diff.sum() / max(1, mask.sum()); good = mask.sum() > 400 and share < 0.2; ok = ok and good
        Image.fromarray(full.astype('uint8')).save(os.path.join(OUT, f'ghost-{kind}-{x0}-{z}.png'))
        print(('ok   ' if good else 'FAIL ') + f'{kind} at x {x0}, z {z}: silhouette {mask.sum()} px, {share * 100:.1f}% of them show something other than the foe', flush=True)
    print('page errors', errs[:2]); b.close()
sys.exit(0 if ok and not errs else 1)
