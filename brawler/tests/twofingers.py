# (DevTools touchEnd: the points in the list are the ones that are LIFTED, not the ones that stay.)
# Two real touch points: one holds the stick, the other presses SHIELD, a punch or GRAB. Nothing may stay down after the second finger has gone, whichever way it goes, and the stick must not notice.
#   py -3 brawler/tests/twofingers.py [folder with other files]
import http.server, functools, os, socket, sys, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); WHERE = sys.argv[1] if len(sys.argv) > 1 else ROOT
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
    def copyfile(self, a, b):
        try: super().copyfile(a, b)
        except ConnectionError: pass
    def translate_path(self, path): q = WHERE + path.split('?')[0].split('#')[0]; return q if os.path.isfile(q) else super().translate_path(path)
with socket.socket() as s: s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start(); bad = 0
LOOK = """(sel) => { const p = __suds.g.players[0], b = [...document.querySelectorAll(sel)].find((e) => e.offsetParent !== null || true); return {st: p.state, prev: !!p.prev?.block, down: document.querySelectorAll('#pads .pad.down').length, vx: Math.abs(p.vx) > 0.2, x: p.x}; }"""
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu', '--mute-audio'])
    for shape, (W, H) in {'upright': (390, 844), 'side': (844, 390)}.items():
        ctx = b.new_context(viewport={'width': W, 'height': H}, is_mobile=True, has_touch=True); page = ctx.new_page(); cdp = ctx.new_cdp_session(page)
        page.goto(f'http://127.0.0.1:{PORT}/brawler/?autostart=story&intro=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
        page.evaluate("() => { const g = __suds.g; g.spawnT = 1e9; setInterval(() => { g.spawnT = 1e9; g.fighters = g.fighters.filter((f) => f.team !== 1); g.players[0].hp = 100; }, 50); }")
        def mid(sel): return page.evaluate("(s) => { const e = [...document.querySelectorAll(s)].find((q) => q.getBoundingClientRect().width > 8), r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width]; }", sel)
        S = mid('#stick')
        def touch(kind, *pts): cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, x, y in pts]})
        for what, sel in {'SHIELD': '#pads [data-pad=block]', 'punch': '#pads [data-move=jab], #pads [data-pad=punch]', 'GRAB': '#pads [data-pad=grab]'}.items():
            for way in ('let go', 'slid off, then let go', 'cancelled', 'let go while a panel is open'):
                page.evaluate('() => { __suds.g.players[0].x = 20; }'); x, y, w = mid(sel); st = (1, S[0] + S[2] * .33, S[1]); touch('touchStart', (1, S[0], S[1])); touch('touchMove', st); page.wait_for_timeout(120)
                touch('touchStart', st, (2, x, y)); page.wait_for_timeout(220); held = page.evaluate(LOOK, sel); mv = ''
                if way.startswith('slid'):
                    for k in range(1, 7): touch('touchMove', st, (2, x - k * w * .35, y - k * w * .35)); page.wait_for_timeout(20)
                    x -= 6 * w * .35; y -= 6 * w * .35
                if way == 'cancelled': touch('touchCancel')
                elif way.endswith('open'): page.evaluate("() => document.querySelector('#pauseBtn').click()"); page.wait_for_timeout(150); touch('touchEnd', (2, x, y)); page.wait_for_timeout(100); page.evaluate("() => { const r = [...document.querySelectorAll('#screen button')].find((q) => /resume|continue|back|play/i.test(q.textContent)); r && r.click(); }")
                else: touch('touchEnd', (2, x, y))
                page.wait_for_timeout(420); a = page.evaluate(LOOK, sel); page.wait_for_timeout(250); c = page.evaluate(LOOK, sel); walks = abs(c['x'] - a['x']) > .2
                ok = not c['prev'] and c['st'] != 'block' and not c['down'] and (way in ('cancelled', 'let go while a panel is open') or walks) and (what != 'SHIELD' or held['st'] == 'block'); bad += not ok
                print(('ok   ' if ok else 'FAIL ') + f'{shape} {what}, stick held, {way}: during {held["st"]}, after {c["st"]}, controls down {c["down"]}, shield input {c["prev"]}, walks on {walks}', flush=True)
                if way != 'cancelled': touch('touchEnd', st)
                page.wait_for_timeout(200)
        ctx.close()
    b.close()
sys.stdout.flush(); os._exit(1 if bad else 0)
