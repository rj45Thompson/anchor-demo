# Foe against Suds: saturation, brightness and brightness spread (standard deviation of luma) inside each one's silhouette, in the same frame, for every foe kind at the back and the front of the lane. Silhouette = the figure alone in unlit magenta, rendered in the same task as the real frame.
#   py -3 brawler/tests/foewash.py <out folder> [local|url]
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
JS = """() => { const V = __suds.view, g = __suds.g, R = V.r, S = V.scene, cam = V.cam, out = {}; const grab = () => R.domElement.toDataURL('image/png');
  let Mat = null; S.traverse((o) => { if (!Mat && o.material && o.material.type === 'MeshBasicMaterial') Mat = o.material.constructor; });
  R.render(S, cam); out.all = grab();
  for (const [name, f] of [['foe', window.__ff], ['hero', g.players[0]]]) { const pu = V.puppets.get(f.id), mats = []; pu.root.traverse((o) => { if (o.isMesh && o.material) mats.push([o, o.material]); });
    mats.forEach(([o]) => { const n = new Mat({color: 0xff00ff, toneMapped: false, fog: false}); n.skinning = !!o.isSkinnedMesh; o.material = n; });
    const hide = []; S.children.forEach((c) => { if (c !== pu.root && c.visible) hide.push(c); }); hide.forEach((c) => { c.visible = false; }); const bg = S.background; S.background = null; R.setClearColor(0x000000, 1); R.render(S, cam); out[name] = grab();
    hide.forEach((c) => { c.visible = true; }); S.background = bg; mats.forEach(([o, m]) => { o.material = m; }); }
  return out; }"""
def dec(u): return np.asarray(Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGB')).astype(float)
def stats(im, sil):
    px = im[sil]; luma = px @ np.array([0.2126, 0.7152, 0.0722]); mx = px.max(axis=1); mn = px.min(axis=1); return luma.mean(), luma.std(), ((mx - mn) / np.maximum(mx, 1)).mean()
ok = True
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); page = b.new_page(viewport={'width': 844, 'height': 390}); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(BASE + '?autostart=story&intro=0&cloth=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    for kind in ('pigeon', 'baker', 'karate', 'presser'):
        for z in (0.5, 2.2):
            page.evaluate("([kind, z]) => { const g = __suds.g, C = __suds.core, p = g.players[0]; g.fighters.filter((f) => f.team === 1).forEach((f) => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.fighters = [p]; p.hp = 1e5; p.x = 22.2; p.z = 2.2; p.face = 1; const f = C.spawnForTest(g, kind, 24.2, z); f.hp = f.max = 1e6; f.frozen = true; f.face = -1; window.__ff = f; }", [kind, z]); page.wait_for_timeout(1400)
            r = page.evaluate(JS); A = dec(r['all']); sf, sh = dec(r['foe']).sum(axis=2) > 200, dec(r['hero']).sum(axis=2) > 200
            lf, df, sf_ = stats(A, sf); lh, dh, sh_ = stats(A, sh); good = sf_ >= 0.5 and df >= 0.6 * dh; ok = ok and good
            print(('ok   ' if good else 'FAIL ') + f'{kind:7s} z {z}: foe luma {lf:5.1f} spread {df:5.1f} saturation {sf_:.2f}  | Suds luma {lh:5.1f} spread {dh:5.1f} saturation {sh_:.2f}  | spread ratio {df / dh:.2f}', flush=True)
            if z == 2.2: Image.fromarray(A.astype('uint8')).save(os.path.join(OUT, f'{kind}.png'))
    print('page errors', errs[:2]); b.close()
sys.exit(0 if ok and not errs else 1)
