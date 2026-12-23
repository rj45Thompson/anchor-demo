# One frame of a running song with the 3D stage loaded. py -3 jukebox/tools/still.py <out.png> [portrait] [t=seconds]
import functools, http.server, pathlib, sys, threading, time
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]; OUT = pathlib.Path(sys.argv[1]); OUT.parent.mkdir(parents=True, exist_ok=True)
PORT = 'portrait' in sys.argv; T = float(next((a[2:] for a in sys.argv if a.startswith('t=')), '14'))
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.webp': 'image/webp', '.glb': 'model/gltf-binary'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(viewport={'width': 390, 'height': 844} if PORT else {'width': 844, 'height': 390}); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text[:160]) if m.type == 'error' else None)
    if 'flat' in sys.argv: pg.context.new_cdp_session(pg).send('Emulation.setCPUThrottlingRate', {'rate': 4})   # a slow device: the page keeps the flat stage
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/jukebox/', wait_until='networkidle')
    pg.wait_for_function('window.jukebox && window.jukebox.bundle && window.jukebox.backend', timeout=60000)
    pg.keyboard.press('KeyK')
    pg.wait_for_function('!document.getElementById("play").disabled', timeout=10000)
    try: pg.wait_for_function('window.jukebox.bandDone === true', timeout=int(__import__('os').environ.get('BANDWAIT','120000')))
    except Exception: print('stage not ready in 120 s')
    pg.evaluate('document.getElementById("play").click()')
    pg.wait_for_function('window.jukebox.running === true', timeout=20000)
    # a scripted player keeps the streak up: press each lane on the beat is not needed for a still; just wait
    if 'hype' in sys.argv: pg.evaluate('for (const s of window.jukebox.play.seats.values()) { s.combo = 45; }')
    pg.wait_for_timeout(int(T * 1000)); pg.screenshot(path=str(OUT)); print('stage', pg.evaluate('!!window.jukebox.stage'), 'backend', pg.evaluate('window.jukebox.backend.name'), 'errors', errs[:4]); b.close()
