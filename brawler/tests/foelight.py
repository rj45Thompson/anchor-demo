# Which light, emissive or environment term washes out a foe (luma/saturation inside his silhouette, upper half against lower half). Old note: every foe material becomes an unlit pure magenta (MeshBasicMaterial, no tone mapping, no fog); then the frame is rendered twice in ONE task (nothing moves between them):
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
        res = page.evaluate("""() => { const V = __suds.view, f = window.__ff, pu = V.puppets.get(f.id), R = V.r, S = V.scene, cam = V.cam; const out = {}; const grab = () => R.domElement.toDataURL('image/png');
          let Mat = null; S.traverse((o) => { if (!Mat && o.material && o.material.type === 'MeshBasicMaterial') Mat = o.material.constructor; });
          const mats = []; pu.root.traverse((o) => { if (o.isMesh && o.material) mats.push([o, o.material]); });
          // silhouette: magenta foe alone
          mats.forEach(([o, m]) => { const n = new Mat({color: 0xff00ff, toneMapped: false, fog: false}); n.skinning = !!o.isSkinnedMesh; o.material = n; });
          const hide = []; S.children.forEach((c) => { if (c !== pu.root && c.visible) hide.push(c); }); hide.forEach((c) => { c.visible = false; }); const bg = S.background; S.background = null; R.setClearColor(0x000000, 1); R.render(S, cam); out.sil = grab();
          hide.forEach((c) => { c.visible = true; }); S.background = bg; mats.forEach(([o, m]) => { o.material = m; });
          const lights = S.children.filter((c) => c.isLight); const em = []; pu.root.traverse((o) => { if (o.isMesh && o.material && o.material.emissive) em.push([o.material, o.material.emissive.clone(), o.material.emissiveIntensity]); });
          R.render(S, cam); out.all = grab();
          lights.forEach((l, i) => { const v = l.visible; l.visible = false; R.render(S, cam); out['nolight' + i + ':' + l.type] = grab(); l.visible = v; });
          em.forEach(([m]) => m.emissive.setRGB(0, 0, 0)); R.render(S, cam); out.noemissive = grab(); em.forEach(([m, c]) => m.emissive.copy(c));
          const envs = S.environment; S.environment = null; R.render(S, cam); out.noenv = grab(); S.environment = envs;
          return out; }""")
        def dec(u): return np.asarray(Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGB')).astype(int)
        sil = dec(res['sil']).sum(axis=2) > 200; ys, xs = np.nonzero(sil); top, bot = ys.min(), ys.max(); lines = []
        for k, v in res.items():
            if k == 'sil': continue
            im = dec(v); px = im[sil]; lum = px.mean(); mx = px.max(axis=1); mn = px.min(axis=1); sat = ((mx - mn) / np.maximum(mx, 1)).mean()
            upper = im[sil & (np.arange(im.shape[0])[:, None] < top + (bot - top) * 0.45)]; lower = im[sil & (np.arange(im.shape[0])[:, None] >= top + (bot - top) * 0.55)]
            lines.append(f'  {k:34s} mean luma {lum:6.1f}  saturation {sat:.2f}  upper-half luma {upper.mean():6.1f}  lower-half luma {lower.mean():6.1f}')
        info = page.evaluate("() => { const V = __suds.view, f = window.__ff, pu = V.puppets.get(f.id), hero = V.puppets.get(__suds.g.players[0].id), o = []; for (const [nm, p] of [['foe', pu], ['hero', hero]]) p.root.traverse((m) => { if (m.isMesh && m.material && m.material.emissive) o.push([nm, m.material.type, m.material.emissive.toArray().map((v) => +v.toFixed(3)), +m.material.emissiveIntensity.toFixed(2), !!m.material.emissiveMap, !!m.material.map, m.material.transparent, +m.material.opacity.toFixed(2), +(m.material.metalness || 0).toFixed(2), +(m.material.roughness || 0).toFixed(2)]); }); return o; }")
        print('materials [who, type, emissive rgb, intensity, emissiveMap, map, transparent, opacity, metal, rough]:'); [print('   ', r) for r in info[:8]]
        print(f'z {z}: silhouette {int(sil.sum())} px'); print('\n'.join(lines), flush=True)
    print('page errors', errs[:2]); b.close()
