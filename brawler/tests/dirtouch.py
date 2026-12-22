# DIRECTION on a phone: turn with the thumb and hit in the same instant, both ways, punch and kick; frames to LOOK at.
# (derived from feeltouch.py) FEEL TEST on a phone: a whole fight at 844x390 with real touch events (stick drag + pad taps through CDP), a notch (48 px) simulated on both sides,
# a frame every 300 ms into one contact sheet. Look at the pictures: health bars, barks, blows, nothing under the notch.
#   py -3 brawler/tests/feeltouch.py <out folder>
import http.server, functools, io, os, socket, sys, threading
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as s: s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
def notch(route):   # the CSS as a notched phone would see it
    r = route.fetch(); b = r.text()
    b = b.replace('env(safe-area-inset-left)', '48px').replace('env(safe-area-inset-right)', '48px').replace('env(safe-area-inset-top)', '0px').replace('env(safe-area-inset-bottom)', '20px')
    route.fulfill(response=r, body=b)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome')
    ctx = b.new_context(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True, device_scale_factor=2)
    ctx.route('**/style.css*', notch)
    page = ctx.new_page(); page.goto(f'http://127.0.0.1:{PORT}/brawler/'); page.wait_for_selector('#start', timeout=30000); page.tap('#start'); page.tap('#mstory'); (page.tap('#p1') if page.query_selector('#p1') else None); page.tap('[data-pick="mags"]')
    for _ in range(4):
        try: page.tap('text=SKIP', timeout=800)
        except Exception: pass
    page.wait_for_function("() => __suds.mode === 'play'", timeout=10000)
    cdp = ctx.new_cdp_session(page)
    def touch(kind, pts): cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': pts})
    def rect(sel): return page.evaluate("(s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width]; }", sel)
    sx, sy, sw = rect('#stick'); px, py_, _ = rect('[data-pad="punch"]'); kx, ky, _ = rect('[data-pad="kick"]'); bx, by, _ = rect('[data-pad="block"]')
    page.wait_for_timeout(1500)
    page.evaluate("""() => { const g = __suds.g, C = __suds.core; g.spawnT = 1e9; g.fighters.filter(f => f.team === 1).forEach(f => { f.hp = 0; f.state = 'ko'; }); window.__mk = (x) => { const t = C.newGame({area: 'yards'}); t.spawnT = 0; t.players[0].x = 60; for (let i = 0; i < 600 && !t.fighters.some(f => f.team === 1); i++) C.step(t, 1 / 60, [{}]); const f = t.fighters.find(f => f.team === 1); Object.assign(f, {id: g.nextId++, kind: 'pigeon', hp: 9999, max: 9999, x, z: g.players[0].z, y: 0, vx: 0, vz: 0, state: 'idle', frozen: true, face: -1, inv: 0}); g.fighters.push(f); return f.id; }; }""")
    sx, sy, sw = rect('#stick'); stick = lambda dx, dy: [{'x': sx + dx, 'y': sy + dy, 'id': 1}]
    frames = []; rows = []
    for side in (-1, 1):
        for blow in ('punch', 'kick'):
            page.evaluate(f"() => {{ const p = __suds.g.players[0]; p.x = 12; p.face = {-side}; p.state = 'idle'; __suds.g.fighters = __suds.g.fighters.filter(f => f.team !== 1); window.__fid = __mk(12 + {side} * 0.95); }}")
            page.wait_for_timeout(400)
            hp0 = page.evaluate("() => __suds.g.fighters.find(f => f.id === __fid).hp")
            bx, by, _ = rect(f'[data-pad="{blow}"]')
            touch('touchStart', stick(sw * 0.45 * side, 0) + [{'x': bx, 'y': by, 'id': 2}])   # thumb pushes toward the foe and the other thumb hits, one instant
            row = []
            for i in range(4):
                page.wait_for_timeout(110); row.append(Image.open(io.BytesIO(page.screenshot())).resize((422, 195)))
            touch('touchEnd', [])
            hp1 = page.evaluate("() => __suds.g.fighters.find(f => f.id === __fid).hp")
            face = page.evaluate("() => __suds.g.players[0].face")
            ok = hp1 < hp0 and face == side; print(('ok   ' if ok else 'FAIL ') + f'{blow} toward {side}: face {face}, foe hp {hp0:.0f} -> {hp1:.0f}'); rows.append(row)
            page.wait_for_timeout(500)
    sheet = Image.new('RGB', (422 * 4, 195 * len(rows)))
    for r, row in enumerate(rows):
        for i, im in enumerate(row): sheet.paste(im, (i * 422, r * 195))
    sheet.save(f'{OUT}/dirtouch.png'); print('saved')
    b.close()
