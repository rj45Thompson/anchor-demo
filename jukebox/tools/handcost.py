# CPU time per frame of the hands passes (drummer, guitar, bass, keys) in ms.  py -3 jukebox/tools/handcost.py [rate=1]   (browser turn, software renderer)
import functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
RATE = float(next((a[5:] for a in sys.argv if a.startswith('rate=')), '1'))
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.webp': 'image/webp', '.glb': 'model/gltf-binary'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(viewport={'width': 844, 'height': 390}); cdp = pg.context.new_cdp_session(pg)
    if RATE != 1: cdp.send('Emulation.setCPUThrottlingRate', {'rate': RATE})
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/jukebox/?wizard=off&backend=gl&stage=keep'); pg.wait_for_function('window.jukebox && window.jukebox.bundle && window.jukebox.backend', timeout=120000)
    pg.keyboard.press('KeyK'); pg.wait_for_function('!document.getElementById("play").disabled', timeout=60000); pg.wait_for_function('window.jukebox.bandDone === true && !!window.jukebox.stage', timeout=300000)
    pg.evaluate('document.getElementById("play").click()'); pg.wait_for_function('window.jukebox.running === true', timeout=60000)
    pg.evaluate('''() => { const st = window.jukebox.stage, T = window.__cost = { n: 0 };
      const wrap = (o, k, name) => { const f = o[k].bind(o); T[name] = 0; o[k] = (...a) => { const t = performance.now(); const r = f(...a); T[name] += performance.now() - t; return r; }; };
      wrap(st.hands.guitar, 'update', 'guitar'); wrap(st.hands.bass, 'update', 'bass'); wrap(st.drummer, 'update', 'drums'); wrap(st.members.keys.keyist, 'update', 'keys');
      const f = () => { T.n++; if (window.jukebox.running) requestAnimationFrame(f); }; requestAnimationFrame(f); }''')
    pg.wait_for_timeout(15000)
    r = pg.evaluate('window.__cost'); n = max(1, r['n'])
    print(f"rate {RATE}: {n} frames; ms per frame: " + ', '.join(f"{k} {r[k] / n:.2f}" for k in ('guitar', 'bass', 'drums', 'keys')) + f"; total {sum(r[k] for k in ('guitar','bass','drums','keys')) / n:.2f}")
    b.close()
