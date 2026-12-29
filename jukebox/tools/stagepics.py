# Renders the 3D stage once per mood with no band and no highway, and saves the pictures the flat look uses behind its canvas.
# py -3 jukebox/tools/stagepics.py <outdir>    (GPU turn; the picture is what the 3D stage looks like at 2x)
import functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parents[2]; OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.webp': 'image/webp', '.glb': 'model/gltf-binary'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
HIDE = 'body > *:not(#band) { visibility: hidden !important; } #band { visibility: visible !important; }'
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
    for name, (w, h) in {'wide': (844, 390), 'tall': (390, 844)}.items():
        ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2); pg = ctx.new_page()
        pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/jukebox/', wait_until='networkidle')
        pg.wait_for_function('window.jukebox && window.jukebox.bundle && window.jukebox.backend', timeout=60000)
        pg.keyboard.press('KeyK'); pg.wait_for_function('!document.getElementById("play").disabled', timeout=10000)
        pg.wait_for_function('window.jukebox.bandDone === true && !!window.jukebox.stage', timeout=120000)
        pg.evaluate('document.getElementById("play").click()'); pg.wait_for_function('window.jukebox.running === true', timeout=20000)
        pg.evaluate('''() => { const st = window.jukebox.stage, sc = st.venue.root.parent, keep = new Set([st.venue.root, sc.children[7], sc.children[8]]);
          for (const c of sc.children) if ((c.type === 'Group' || c.type === 'Mesh') && !keep.has(c)) c.visible = false;
          st.venue.setCrowd(false); st.track.update = () => {}; st.track.group.scale.set(0, 0, 0); st.track.group.traverse((o) => { o.visible = false; }); console.log('track index', sc.children.indexOf(st.track.group)); for (const m of Object.values(st.members)) m.holder.visible = false; }''')
        pg.add_style_tag(content=HIDE)
        for mood, combo in (('calm', 0), ('mid', 20), ('hype', 45)):
            pg.evaluate(f'for (const s of window.jukebox.play.seats.values()) s.combo = {combo}')
            pg.wait_for_timeout(2500)
            f = OUT / f'{name}-{mood}.png'; pg.screenshot(path=str(f))
            im = Image.open(f).convert('RGB'); im.save(OUT / f'stage-{name}-{mood}.webp', 'WEBP', quality=58, method=6)
            print(name, mood, (OUT / f'stage-{name}-{mood}.webp').stat().st_size // 1024, 'KB')
        ctx.close()
    b.close()
