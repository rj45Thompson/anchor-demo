# Close-ups of each player's hands, front and side, at three moments, as one sheet per part.
# py -3 jukebox/tools/hands.py <outdir> [parts=guitar,bass,keys,drums,singer] [t=10]      (GPU turn)
import functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parents[2]; OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
PARTS = (next((a[6:] for a in sys.argv if a.startswith('parts=')), 'guitar,bass,keys,drums,singer')).split(',')
T0 = float(next((a[2:] for a in sys.argv if a.startswith('t=')), '10'))
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.webp': 'image/webp', '.glb': 'model/gltf-binary'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
HIDE = 'body > *:not(#band) { visibility: hidden !important; } #band { visibility: visible !important; }'
SETUP = '''(() => {
  const j = window.jukebox, st = j.stage; window.__shot = null;
  const d = st.draw.bind(st);
  st.draw = (t, play, cam, ...r) => { if (window.__shot) { const s = window.__shot; return d(s.t, play, s.cam, ...r); } return d(t, play, cam, ...r); };
})()'''
AIM = '''([part, view, t, dist]) => {
  const st = window.jukebox.stage, m = st.members[part], THREE = null;
  const hands = []; const re = /(Left|Right)Hand$/;
  (m.keyist ? m.keyist.root : m.puppet ? m.puppet.root : m.model).traverse((o) => { if (o.isBone && re.test(o.name.replace(/^mixamorig:?/, '').replace(/_\\d+$/, ''))) hands.push(o); });
  m.holder.updateMatrixWorld(true);
  const pos = hands.map((h) => { const e = h.matrixWorld.elements; return [e[12], e[13], e[14]]; });
  const c = [0, 1, 2].map((i) => pos.reduce((a, p) => a + p[i], 0) / pos.length);
  const q = m.holder.quaternion, rot = (v) => { const [x, y, z] = v, [qx, qy, qz, qw] = [q.x, q.y, q.z, q.w];
    const ix = qw * x + qy * z - qz * y, iy = qw * y + qz * x - qx * z, iz = qw * z + qx * y - qy * x, iw = -qx * x - qy * y - qz * z;
    return [ix * qw + iw * -qx + iy * -qz - iz * -qy, iy * qw + iw * -qy + iz * -qx - ix * -qz, iz * qw + iw * -qz + ix * -qy - iy * -qx]; };
  const lift = part === 'drums' ? 0.9 : 0.3;
  m.holder.visible = true; if (m.keyist) m.keyist.root.visible = true;
  const dir = view === 'front' ? [0, lift, 1] : view === 'top' ? [0, 1.4, 0.35] : [1, 0.25, 0];
  const span = Math.max(0.3, pos.length > 1 ? Math.hypot(pos[0][0] - pos[1][0], pos[0][1] - pos[1][1], pos[0][2] - pos[1][2]) : 0.3);
  const eye = [c[0] + dir[0] * dist * (0.7 + span), c[1] + 0.08 + dir[1] * dist, c[2] + dir[2] * dist * (0.7 + span)];
  window.__shot = { t, cam: { eye, target: c, up: [0, 1, 0], fov: 0.7, near: 0.05, far: 80 } };
  return { c, span };
}'''
SOFT = 'soft' in sys.argv   # software rendering (browser turn): slow but no card needed
QS = '?backend=gl&stage=keep&wizard=off' if SOFT else '?wizard=off'
FLIPS = [int(x) for x in (next((a[5:] for a in sys.argv if a.startswith('flip=')), '1')).split(',')]
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=(['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] if SOFT else ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11']) + ['--autoplay-policy=no-user-gesture-required'])
    for FLIP in FLIPS:
        OUTF = OUT / f'flip{FLIP}' if len(FLIPS) > 1 else OUT; OUTF.mkdir(parents=True, exist_ok=True)
        pg = b.new_page(viewport={'width': 640, 'height': 480}); pg.add_init_script(f'window.__palmFlip = {FLIP}')
        pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/jukebox/{QS}', wait_until='networkidle')
        pg.wait_for_function('window.jukebox && window.jukebox.bundle && window.jukebox.backend', timeout=60000)
        pg.keyboard.press('KeyK'); pg.wait_for_function('!document.getElementById("play").disabled', timeout=10000)
        pg.wait_for_function('window.jukebox.bandDone === true && !!window.jukebox.stage', timeout=180000)
        pg.evaluate('document.getElementById("play").click()'); pg.wait_for_function('window.jukebox.running === true', timeout=20000)
        pg.evaluate(SETUP); pg.add_style_tag(content=HIDE)
        if 'keys' in PARTS:
            try: print('keys debug', pg.evaluate('JSON.stringify(window.jukebox.stage.members.keys.keyist.debug())'))
            except Exception: pass
        for part in PARTS:
            tiles = []
            for view in ('front', 'side', 'top'):
                for k in range(3):
                    dist = 1.1 if part != 'drums' else 1.4
                    pg.evaluate(AIM, [part, view, T0 + 0.28 * k, dist]); pg.wait_for_timeout(900)
                    f = OUTF / f'{part}-{view}-{k}.png'; pg.screenshot(path=str(f)); tiles.append(Image.open(f).convert('RGB').resize((427, 320)))
            sheet = Image.new('RGB', (427 * 3, 960))
            for i, t in enumerate(tiles): sheet.paste(t, ((i % 3) * 427, (i // 3) * 320))
            sheet.save(OUTF / f'hands-{part}.jpg', quality=82); print(FLIP, part, 'ok')
        pg.close()
    b.close()
