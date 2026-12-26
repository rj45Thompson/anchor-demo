# The foe's bar must never lie over the hero's bars (portrait 390 and 360 wide, one and two players): prints the two rectangles and fails on any overlap.   py -3 brawler/tests/barcheck.py <out folder> [local|url]
import io, sys, os, http.server, functools, socket, threading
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
ok = True
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome')
    for w, h in ((390, 844), (360, 740), (844, 390)):
        ctx = b.new_context(viewport={'width': w, 'height': h}, is_mobile=True, has_touch=True); page = ctx.new_page()
        page.goto(BASE + '?autostart=story&intro=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
        page.evaluate("() => { const g = __suds.g, C = __suds.core, p = g.players[0]; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; p.x = 20; p.face = 1; p.z = 2.2; const f = C.spawnForTest(g, 'pigeon', 21.1, 2.2); f.hp = f.max = 1e6; f.frozen = true; }"); page.wait_for_timeout(600)
        for _ in range(3): page.tap('#pads [data-move=jab]'); page.wait_for_timeout(500)
        page.wait_for_timeout(300)
        r = page.evaluate("() => { const rc = (e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; }; const foe = document.querySelector('#foe'), boss = document.querySelector('#boss'); return {foe: foe && !foe.hidden ? rc(foe) : null, boss: boss && !boss.hidden ? rc(boss) : null, bars: [...document.querySelectorAll('#bars .bar')].map(rc)}; }")
        Image.open(io.BytesIO(page.screenshot())).save(os.path.join(OUT, f'bars-{w}x{h}.png'))
        e = r['foe'] or r['boss']; hit = [x for x in r['bars'] if e and not (e[2] <= x[0] or e[0] >= x[2] or e[3] <= x[1] or e[1] >= x[3])]
        good = e is not None and not hit; ok = ok and good; print(('ok   ' if good else 'FAIL ') + f'{w}x{h}: foe bar {e}, hero bars {r["bars"]}' + (f' OVERLAP {hit}' if hit else ''), flush=True); ctx.close()
    b.close()
print('ok   bars never overlap' if ok else 'FAIL: a bar lies over another'); sys.exit(0 if ok else 1)
