# What costs the frame at 4x slower CPU? Toggles one thing at a time in a normal 3-foe fight and prints median frame time. Both formats.
import os, http.server, functools, socket, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start()
TOG = {
 'base': "() => {}",
 'no shadows': "() => { const v = __suds.view; v.r.shadowMap.enabled = false; v.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); }",
 'no mirror (reflections)': "() => { for (const p of __suds.view.puppets.values()) p.mirror.forEach(m => { m.visible = false; }); }",
 'no rain': "() => { if (__suds.view.rain) __suds.view.rain.visible = false; __suds.view.rainStep = () => {}; }",
 'pixel ratio 1': "() => { __suds.view.r.setPixelRatio(1); }",
 'pixel ratio 0.75': "() => { __suds.view.r.setPixelRatio(0.75); }",
 'no area props/signs (area group hidden)': "() => { __suds.view.area.group.visible = false; }",
 'foes only 1': "() => { const g = __suds.g; g.fighters.filter(f => f.team === 1).slice(1).forEach(f => { f.state = 'ko'; f.x += 80; }); }",
}
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome')
    for name, vw, vh in (('sideways', 844, 390), ('upright', 390, 844)):
        for tk, js in TOG.items():
            if os.environ.get('ONLY') and tk not in os.environ['ONLY'].split(','): continue
            ctx = b.new_context(viewport={'width': vw, 'height': vh}, is_mobile=True, has_touch=True); page = ctx.new_page()
            page.goto(f'http://127.0.0.1:{PORT}/brawler/?autostart=story&intro=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1200)
            page.evaluate("""() => { const g = __suds.g, p = g.players[0]; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); p.x = 14; p.z = 2; p.hp = 9999; for (let i = 0; i < 3; i++) { const f = __suds.core.spawnForTest(g, i % 2 ? 'pigeon' : 'baker', p.x + 2 + i * 1.5, p.z); f.hp = f.max = 9999; } g.spawnT = 1e9; }""")
            page.evaluate(js); page.wait_for_timeout(500)
            cdp = ctx.new_cdp_session(page); cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
            page.evaluate("() => { window.__dt = []; const v = __suds.view, d = v.draw.bind(v); v.draw = (g, dt, t) => { const a = performance.now(); const r = d(g, dt, t); window.__dt.push(performance.now() - a); return r; }; }")
            page.wait_for_timeout(5000)
            if os.environ.get('SHOT') and tk == 'base': page.screenshot(path=os.path.join(os.environ['SHOT'], f'{name}.png'))
            ft = sorted(page.evaluate('() => window.__dt')); info = page.evaluate('() => { const i = __suds.view.r.info; return [i.render.calls, i.render.triangles]; }'); ctx.close()
            print(f'{name:9} {tk:42} draw() median {ft[len(ft)//2]:5.1f} ms mean {sum(ft)/len(ft):5.1f} p95 {ft[int(len(ft)*.95)]:5.1f}  draw calls {info[0]} triangles {info[1]}', flush=True)
    b.close()
