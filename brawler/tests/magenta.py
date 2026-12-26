# The washed foe, by numbers: every foe material becomes an unlit pure magenta (MeshBasicMaterial, no tone mapping, no fog); then the frame is rendered twice in ONE task (nothing moves between them):
# A = the whole scene, S = only the foe. Inside the silhouette S, how many pixels of A are pure magenta? Pure everywhere: nothing lies in front of him (the washed look is his material, light or post).
# Not pure: something lies in front, and the pixels say what colour/shape.   py -3 brawler/tests/magenta.py <out> [local|url]
import io, sys, os, base64, http.server, functools, socket, threading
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
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); page = b.new_page(viewport={'width': 844, 'height': 390}); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(BASE + '?autostart=story&intro=0&cloth=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
        for x0, z in ((24, 0.3), (24, 2.6)):
        page.evaluate("""([x0, z]) => { const V = __suds.view, g = __suds.g, C = __suds.core, p = g.players[0]; g.fighters.filter((f) => f.team === 1).forEach((f) => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.fighters = [p]; p.hp = 1e5; p.x = x0 - 2.0; p.z = 2.0; p.face = 1; const f = C.spawnForTest(g, 'pigeon', x0, z); f.hp = f.max = 1e6; f.frozen = true; f.face = -1; window.__ff = f; }""", [x0, z]); page.wait_for_timeout(1500)
        res = page.evaluate("""() => { const V = __suds.view, f = window.__ff, pu = V.puppets.get(f.id), R = V.r, S = V.scene, cam = V.cam; const MB = pu.root.children.find((c) => c.isSkinnedMesh || c.isMesh) ? null : null;
          const orig = []; let Mat = null; V.scene.traverse((o) => { if (!Mat && o.material && o.material.constructor && o.material.constructor.name === 'MeshBasicMaterial') Mat = o.material.constructor; });
          pu.root.traverse((o) => { if (o.isMesh && o.material) { orig.push([o, o.material]); const m = new Mat({color: 0xff00ff, toneMapped: false, fog: false}); m.skinning = !!o.isSkinnedMesh; o.material = m; } });
          const hide = []; S.children.forEach((c) => { if (c !== pu.root && c.visible) hide.push(c); });
          const grab = () => R.domElement.toDataURL('image/png'); R.render(S, cam); const A = grab();
          hide.forEach((c) => { c.visible = false; }); const bgOld = S.background; S.background = null; R.setClearColor(0x000000, 1); R.render(S, cam); const Sd = grab();
          hide.forEach((c) => { c.visible = true; }); S.background = bgOld; orig.forEach(([o, m]) => { o.material = m; });
          return {A, S: Sd, preserve: R.getContext().getContextAttributes().preserveDrawingBuffer}; }""")
        def dec(u): return np.asarray(Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGB')).astype(int)
        A, Sx = dec(res['A']), dec(res['S']); sil = Sx.sum(axis=2) > 200; mag = (np.abs(A - np.array([255, 0, 255])).sum(axis=2) < 40)
        pure = (sil & mag).sum() / max(1, sil.sum()); other = sil & ~mag
        Image.fromarray(A.astype('uint8')).save(os.path.join(OUT, f'A-{z}.png')); Image.fromarray((sil * 255).astype('uint8')).save(os.path.join(OUT, f'S-{z}.png'))
        ys, xs = np.nonzero(sil); top, bot = ys.min(), ys.max(); band = [(int(top + (bot - top) * k / 5), float(mag[int(top + (bot - top) * k / 5):int(top + (bot - top) * (k + 1) / 5), :][sil[int(top + (bot - top) * k / 5):int(top + (bot - top) * (k + 1) / 5), :]].mean())) for k in range(5)]
        print(f'z {z}: silhouette {int(sil.sum())} px, {pure * 100:.1f}% pure magenta; by height band (top to bottom): ' + ', '.join(f'{v * 100:.0f}%' for _, v in band) + f'; preserveDrawingBuffer {res["preserve"]}', flush=True)
        if other.sum():
            cols = A[other]; print('   not-magenta pixels inside him: mean colour', cols.mean(axis=0).round(0).tolist(), 'share', round(float(other.sum() / sil.sum()), 3), flush=True)
    print('page errors', errs[:2]); b.close()
