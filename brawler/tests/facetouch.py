# JUICE capture (combo counter, flashes, hit-stop) - same touch rig as feeltouch.py; optional 2nd arg = base URL (the live page, for the 'before')
# FEEL TEST on a phone: a whole fight at 844x390 with real touch events (stick drag + pad taps through CDP), a notch (48 px) simulated on both sides,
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
    page = ctx.new_page(); page.on('pageerror', lambda e: print('PAGEERR', e)); BASE = sys.argv[2] if len(sys.argv) > 2 else f'http://127.0.0.1:{PORT}/brawler/'; page.goto(BASE); page.wait_for_selector('#start', timeout=30000); page.tap('#start'); page.tap('#mstory'); page.tap('#p1'); page.tap('[data-pick="mags"]')
    for _ in range(4):
        try: page.tap('text=SKIP', timeout=800)
        except Exception: pass
    page.wait_for_function("() => __suds.mode === 'play'", timeout=10000)
    cdp = ctx.new_cdp_session(page)
    def touch(kind, pts): cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': pts})
    def rect(sel): return page.evaluate("(s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width]; }", sel)
    sx, sy, sw = rect('#stick'); px, py_, _ = rect('[data-pad="punch"]'); kx, ky, _ = rect('[data-pad="kick"]'); bx, by, _ = rect('[data-pad="block"]')
    page.wait_for_timeout(3500)   # the first street's banner and first gang
    frames = []
    def shot():
        if os.environ.get('JUICE') and not page.evaluate("() => document.querySelector('#combo')?.classList.contains('on')"): return
        frames.append(Image.open(io.BytesIO(page.screenshot())).resize((844, 390)))
    stick = lambda dx, dy: [{'x': sx + dx, 'y': sy + dy, 'id': 1}]
    tap = lambda x, y, i: (touch('touchStart', [{'x': x, 'y': y, 'id': i}] ), None)
    plan = [('punch', 0)] * 24
    touch('touchStart', stick(0, 0)); touch('touchMove', stick(sw * 0.4, 0)); page.wait_for_timeout(1500); touch('touchMove', stick(0, 0)); page.evaluate("() => { const f = __suds.g.fighters.filter(f => f.team === 1)[0]; if (f) { f.x = __suds.g.players[0].x + 1.2; f.z = __suds.g.players[0].z; } }")
    ok = 0; rows = []
    for i in range(12):
        side = 1 if i % 2 else -1
        page.evaluate("(side) => { const g = __suds.g, p = g.players[0], es = g.fighters.filter(f => f.team === 1 && f.state !== 'ko'); p.face = -side; if (es[0]) { es[0].x = p.x + side * 1.0; es[0].z = p.z; es[0].state = 'idle'; } if (es[1]) { es[1].x = p.x - side * 3.0; es[1].z = p.z; } }", side)
        touch('touchStart', stick(0, 0) + [{'x': px, 'y': py_, 'id': 2}]); page.wait_for_timeout(100)
        face = page.evaluate("() => { const g = __suds.g, p = g.players[0], o = g.fighters.filter(f => f.team === 1 && f.state !== 'ko' && f.state !== 'down' && f.state !== 'getup').sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0]; return o ? (Math.sign(o.x - p.x) === p.face ? 1 : -1) : 1; }"); shot(); page.wait_for_timeout(120); shot(); touch('touchEnd', []); page.wait_for_timeout(500)
        rows.append(face); ok += face == 1
    print('facing near foe with no stick:', ok, 'of 12', rows)
    try: touch('touchEnd', [])
    except Exception: pass
    info = page.evaluate("() => ({hp: __suds.g.players[0].hp, foes: __suds.g.fighters.filter(f => f.team === 1).length, area: __suds.g.area})")
    print('after', info)
    W, H = 844, 390; hot = [i for i, im in enumerate(frames)]; sheet = Image.new('RGB', (W * 3, H * 4))
    for i, im in enumerate(frames[:12]): sheet.paste(im, ((i % 3) * W, (i // 3) * H))
    sheet.save(f'{OUT}/facetouch.png'); print('saved')
    b.close()
