# Where does the JS time of one frame go at 4x slower CPU? view.draw() split into renderer.render() (draw-call submission, skinning upload) and the rest (puppet animation, camera, sparks).
import os, http.server, functools, socket, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome')
    for name, vw, vh in (('sideways', 844, 390), ('upright', 390, 844)):
        ctx = b.new_context(viewport={'width': vw, 'height': vh}, is_mobile=True, has_touch=True); page = ctx.new_page()
        page.goto(f'http://127.0.0.1:{PORT}/brawler/?autostart=story&intro=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
        page.evaluate("""() => { const g = __suds.g, p = g.players[0]; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); p.x = 14; p.z = 2; p.hp = 9999; for (let i = 0; i < 3; i++) { const f = __suds.core.spawnForTest(g, i % 2 ? 'pigeon' : 'baker', p.x + 2 + i * 1.5, p.z); f.hp = f.max = 9999; } g.spawnT = 1e9; }""")
        page.wait_for_timeout(500); cdp = ctx.new_cdp_session(page); cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
        page.evaluate("""() => { window.__A = []; const v = __suds.view, d = v.draw.bind(v), r = v.r, rr = r.render.bind(r); let rt = 0; r.render = (s, c) => { const a = performance.now(); rr(s, c); rt += performance.now() - a; }; v.draw = (g, dt, t) => { rt = 0; const a = performance.now(); d(g, dt, t); window.__A.push([performance.now() - a, rt]); }; }""")
        page.wait_for_timeout(5000); A = page.evaluate('() => window.__A'); ctx.close()
        tot = sorted(x[0] for x in A); rend = sorted(x[1] for x in A); m = len(A) // 2
        print(f'{name}: draw() median {tot[m]:.1f} ms of which renderer.render {rend[m]:.1f} ms, the rest (animation, camera, effects) {tot[m] - rend[m]:.1f} ms; {len(A)} frames', flush=True)
    b.close()
