# (add `soft` to run on the software renderer in a browser turn: the poses are the same, only slower)
# Over a whole song, how far each player's hands are from where they belong: guitar and bass hands from their grips on the neck and strings,
# the keyboard player's hands from the key line, the drummer's stick tips from the drum at each hit. Under 4 cm in 95% of frames.
#   py -3 jukebox/tests/hands.gpu.py [secs=40]      (GPU turn: the 3D stage must be built)
import functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]; SECS = float(next((a[5:] for a in sys.argv if a.startswith('secs=')), '40'))
UNIT = 0.84    # a world unit in metres (the drummer is 2.15 units for a man of about 1.8 m)
LIMIT = 0.04 / UNIT
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.webp': 'image/webp', '.glb': 'model/gltf-binary'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
SAMPLE = '''() => { const st = window.jukebox.stage, m = st.members, o = {};
  o.guitar = st.hands.guitar.miss(); o.bass = st.hands.bass.miss();
  o.keys = m.keys.keyist.miss();
  o.drums = st.drummer.check().map((c) => [c.miss, c.lift]); return o; }'''
res = []; chk = lambda n, ok, d='': (res.append(ok), print(('ok   ' if ok else 'FAIL ') + n, d))
SOFT = 'soft' in sys.argv
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=(['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] if SOFT else ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11']) + ['--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(viewport={'width': 844, 'height': 390}); pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/jukebox/' + ('?backend=gl&stage=keep&wizard=off' if SOFT else '?wizard=off'), wait_until='networkidle')
    pg.wait_for_function('window.jukebox && window.jukebox.bundle && window.jukebox.backend', timeout=60000)
    pg.keyboard.press('KeyK'); pg.wait_for_function('!document.getElementById("play").disabled', timeout=10000)
    pg.wait_for_function('window.jukebox.bandDone === true && !!window.jukebox.stage', timeout=240000)
    pg.evaluate('document.getElementById("play").click()'); pg.wait_for_function('window.jukebox.running === true', timeout=20000)
    pg.evaluate('window.jukebox.stage.members.keys.holder.visible = true')
    pg.evaluate("""() => { window.__h = { guitar: [], bass: [], keys: [], drums: [] }; const st = window.jukebox.stage;
      const tick = () => { const h = window.__h; h.guitar.push(...st.hands.guitar.miss()); h.bass.push(...st.hands.bass.miss()); h.keys.push(...st.members.keys.keyist.miss());
        for (const c of st.drummer.check()) if (c.lift < 0.05) h.drums.push(c.miss); if (window.jukebox.running) requestAnimationFrame(tick); };
      requestAnimationFrame(tick); }""")
    pg.wait_for_timeout(int(SECS * 1000))
    data = pg.evaluate('window.__h')
    for k, v in data.items():
        ok = sum(1 for x in v if x <= LIMIT) / max(1, len(v))
        chk(f'{k}: hands within 4 cm in 95% of samples', len(v) > 20 and ok >= 0.95, f'{len(v)} samples, {ok:.0%} within, worst {(max(v) if v else 0) * UNIT * 100:.1f} cm')
    b.close()
print(f'hands: {len(res)} checks, {res.count(False)} failed.'); sys.exit(1 if False in res else 0)
