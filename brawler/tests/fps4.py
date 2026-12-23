# Frame times at 4x slower CPU: normal fighting with 3 foes vs inside THE ZONE, both formats. ?zone=1
import sys, os, http.server, functools, socket, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start(); BASE = f'http://127.0.0.1:{PORT}/brawler/'
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome')
    for name, vw, vh in (('sideways', 844, 390), ('upright', 390, 844)):
        ctx = b.new_context(viewport={'width': vw, 'height': vh}, is_mobile=True, has_touch=True); page = ctx.new_page()
        page.goto(BASE + '?autostart=story&intro=0&zone=1'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
        cdp = ctx.new_cdp_session(page); cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
        page.evaluate("""() => { window.__ft = []; window.__lt = 0; window.__zz = false; (function t(n) { if (window.__lt) window.__ft.push([n - window.__lt, __suds.g.zone ? 1 : 0]); window.__lt = n; requestAnimationFrame(t); })(0); }""")
        page.evaluate("""() => { const g = __suds.g, p = g.players[0]; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); p.x = 14; p.z = 2; p.hp = 999; for (let i = 0; i < 3; i++) { const f = __suds.core.spawnForTest(g, i % 2 ? 'pigeon' : 'baker', p.x + 2 + i * 1.5, p.z); f.hp = f.max = 999; } g.spawnT = 1e9; }""")
        page.wait_for_timeout(6000)
        page.evaluate("() => { const p = __suds.g.players[0]; p.meter = 1; }")
        for k in range(8): page.keyboard.press('KeyL' if k else 'KeyO'); page.wait_for_timeout(120)
        page.evaluate("() => { __suds.g.players[0].meter = 1; }"); page.keyboard.down('KeyO'); page.keyboard.down('KeyL'); page.wait_for_timeout(100); page.keyboard.up('KeyO'); page.keyboard.up('KeyL')
        for i in range(30):
            page.keyboard.press(['KeyU', 'KeyI', 'KeyO', 'KeyJ', 'KeyK', 'KeyL'][i % 6]); page.wait_for_timeout(230)
        ft = page.evaluate('() => window.__ft'); ctx.close()
        for lab, z in (('normal fight', 0), ('in the zone', 1)):
            v = sorted(x[0] for x in ft if x[1] == z)
            print(f'{name} {lab}: median {v[len(v)//2]:.1f} ms ({1000/v[len(v)//2]:.0f} fps), p95 {v[int(len(v)*.95)]:.1f} ms over {len(v)} frames' if v else f'{name} {lab}: no frames')
    b.close()
