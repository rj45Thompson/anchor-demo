# Why does a CDP finger on the joystick stop after about 0.3 s? Logs every pointer/touch event on window while the finger stays down 2.5 s (street, fight, shop), plus the computed touch-action of the stick's whole chain.
#   py -3 brawler/tests/touchcancel.py [local|url]
import sys, os, http.server, functools, socket, threading, time, json
from playwright.sync_api import sync_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'local'
if BASE == 'local':
    ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
    class Q(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
        def log_message(self, *a): pass
    with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
    threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start(); BASE = f'http://127.0.0.1:{PORT}/brawler/'
LOGJS = """() => { window.__ev = []; const t0 = performance.now(); for (const k of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture','gotpointercapture','touchstart','touchmove','touchend','touchcancel','blur','visibilitychange','pagehide']) addEventListener(k, (e) => window.__ev.push([Math.round(performance.now() - t0), k, (e.target && (e.target.id || e.target.className || e.target.nodeName)) + '', e.pointerType || '', e.clientX | 0]), true); }"""
CHAIN = """() => { const out = []; let e = document.querySelector('#stick'); while (e) { out.push(e.nodeName + (e.id ? '#' + e.id : '') + ' touch-action=' + getComputedStyle(e).touchAction + ' pe=' + getComputedStyle(e).pointerEvents); e = e.parentElement; } return out; }"""
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); ctx = b.new_context(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True); page = ctx.new_page(); cdp = ctx.new_cdp_session(page)
    page.goto(BASE + '?autostart=story&intro=0&shop=1'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    print('touch-action chain of #stick:', json.dumps(page.evaluate(CHAIN), indent=1))
    page.evaluate("() => { const g = __suds.g, C = __suds.core; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.players[0].hp = 1e5; }")
    def finger(label, secs=2.5, jitter=True):
        page.evaluate(LOGJS); z = page.locator('#stick').bounding_box(); cx, cy, r = z['x'] + z['width'] / 2, z['y'] + z['height'] / 2, z['width'] * 0.36; x0 = page.evaluate("() => __suds.g.players[0].x")
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': cx + 0.8 * r, 'y': cy, 'id': 7}]}); t0 = time.time(); k = 0
        while time.time() - t0 < secs:
            if jitter: k += 1; cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': cx + (0.8 + 0.1 * (k % 2)) * r, 'y': cy, 'id': 7}]})
            page.wait_for_timeout(60)
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); page.wait_for_timeout(200)
        ev = page.evaluate("() => window.__ev"); x1 = page.evaluate("() => __suds.g.players[0].x"); kinds = {}
        for t, k_, tg, pt, cx_ in ev: kinds[k_] = kinds.get(k_, 0) + 1
        ends = [e for e in ev if e[1] in ('pointercancel', 'touchcancel', 'pointerup', 'touchend', 'lostpointercapture')]
        print(f'{label}: hero moved {x1 - x0:.1f} m in {secs} s; events {kinds}; first ending events {ends[:3]}', flush=True)
    finger('street, finger with small moves'); finger('street, finger holding still (no moves)', jitter=False)
    page.evaluate("() => { const g = __suds.g, C = __suds.core, p = g.players[0]; p.x = 12; const f = C.spawnForTest(g, 'baker', 20, 2.2); f.hp = f.max = 1e6; }"); finger('fight, baker alive')
    page.evaluate("() => { const g = __suds.g, C = __suds.core; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); C.enterArea(g, 'oddshop', 2.0); }"); page.wait_for_timeout(2000); finger('shop')
    b.close()
