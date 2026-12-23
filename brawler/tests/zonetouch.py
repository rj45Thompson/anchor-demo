# THE ZONE by real touch: five zones in a row (1, 3 and 5 foes), taps on the painted pad (CDP touch), both formats, with the CPU 4x slower for the frame times. ?zone=1.
#   py -3 brawler/tests/zonetouch.py [local|url]
import sys, os, random, http.server, functools, socket, threading
from playwright.sync_api import sync_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'local'; random.seed(4)
if BASE == 'local':
    ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
    class Q(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
        def log_message(self, *a): pass
    with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
    threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start(); BASE = f'http://127.0.0.1:{PORT}/brawler/'
bad = []
def check(ok, what):
    print(('ok   ' if ok else 'FAIL ') + what, flush=True)
    if not ok: bad.append(what)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome')
    for name, vw, vh in (('sideways', 844, 390), ('upright', 390, 844)):
        ctx = b.new_context(viewport={'width': vw, 'height': vh}, is_mobile=True, has_touch=True); page = ctx.new_page(); errs = []
        page.on('pageerror', lambda e: errs.append(str(e))); page.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        page.goto(BASE + '?autostart=story&intro=0&zone=1'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
        cdp = ctx.new_cdp_session(page); cdp.send('Emulation.setCPUThrottlingRate', {'rate': 4})
        page.evaluate("""() => { window.__ft = []; window.__lt = 0; (function t(n) { if (window.__lt && __suds.g.zone) window.__ft.push(n - window.__lt); window.__lt = n; requestAnimationFrame(t); })(0); }""")
        def center(sel):
            r = page.evaluate("(s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }", sel); return r
        pads = {m: center(f'#pads [data-move={m}]') for m in ('jab', 'hook', 'upper', 'front', 'kick', 'heavykick')}; sp = center('[data-pad=special]')
        check(all(pads.values()) and sp, f'{name}: the pad buttons are on the screen'); started = 0; finished = 0
        for z, nf in enumerate((1, 3, 5, 3, 1)):
            page.evaluate("""(n) => { const g = __suds.g, p = g.players[0]; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); p.hp = 150; p.x = 14 + 0; p.z = 2; p.face = 1; p.meter = 1; for (let i = 0; i < n; i++) { const f = __suds.core.spawnForTest(g, i % 2 ? 'pigeon' : 'baker', p.x + 1.3 + i * 1.6, p.z + (i % 3 - 1) * 0.3); f.hp = f.max = 400; f.frozen = true; } g.spawnT = 1e9; }""", nf)
            page.wait_for_timeout(300); page.touchscreen.tap(*sp); page.wait_for_timeout(500)
            if page.evaluate('() => !!__suds.g.zone'): started += 1
            seq = ['jab', 'jab', 'hook', 'upper', 'front', 'kick', 'heavykick', 'jab', 'hook', 'front', 'heavykick', 'upper']
            for m in seq:
                if page.evaluate('() => !__suds.g.zone'): break
                page.touchscreen.tap(*pads[m]); page.wait_for_timeout(260)
            t0 = page.evaluate('() => performance.now()')
            page.wait_for_function('() => !__suds.g.zone', timeout=20000); finished += 1; page.wait_for_timeout(600)
        ft = sorted(page.evaluate('() => window.__ft')); mode = page.evaluate('() => __suds.mode'); ctx.close()
        med = ft[len(ft) // 2] if ft else 0; p95 = ft[int(len(ft) * 0.95)] if ft else 0
        check(started == 5 and finished == 5, f'{name}: five zones in a row by touch started {started}, ended {finished}'); check(mode == 'play' and not errs, f'{name}: still playing, errors {errs[:2]}')
        print(f'{name} frame time in the zone at 4x slower CPU: median {med:.1f} ms, p95 {p95:.1f} ms over {len(ft)} frames')
    b.close()
raise SystemExit(1 if bad else 0)
