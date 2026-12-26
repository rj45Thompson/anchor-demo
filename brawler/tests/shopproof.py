# close-ups for the lobby master: the jacket when selected, Mick's hands, the foam finger held up. py -3 brawler/tests/shopproof.py <out> [local] (UP=1 upright)
# the shop in three stills: the shop, right after buying, money short. py -3 brawler/tests/shopstill.py <out> [local|url] (UP=1 upright)
import io, sys, os, http.server, functools, socket, threading
from playwright.sync_api import sync_playwright
from PIL import Image
OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True); BASE = sys.argv[2] if len(sys.argv) > 2 else 'local'; UP = os.environ.get('UP')
if BASE == 'local':
    ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
    class Q(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
        def log_message(self, *a): pass
    with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
    threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start(); BASE = f'http://127.0.0.1:{PORT}/brawler/'
VW, VH = (390, 844) if UP else (844, 390); errs = []
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); ctx = b.new_context(viewport={'width': VW, 'height': VH}, is_mobile=True, has_touch=True); page = ctx.new_page(); page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(BASE + '?autostart=story&intro=0&shop=1'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    page.evaluate("() => { const g = __suds.g, p = g.players[0]; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); g.money = 400; g.spawnT = 1e9; __suds.core.enterArea(g, 'oddshop', 3.0); __suds.view.areaId = null; p.hp = 90; }")
    page.wait_for_timeout(1800); shots = {}; shot = lambda n, clip=None: shots.__setitem__(n, Image.open(io.BytesIO(page.screenshot(clip=clip) if clip else page.screenshot())))
    gx = lambda gid: page.evaluate("(id) => __suds.core.AREAS.oddshop.goods.find(g => g[0] === id)[1]", gid)
    def at(x): page.evaluate("(x) => { const p = __suds.g.players[0]; p.x = x; p.z = 1.2; p.face = 1; }", x); page.wait_for_timeout(1100)
    page.add_style_tag(content='#trail,#says,#banner,#helpline,#keyhints{display:none!important}'); page.evaluate("() => { __suds.g.money = 500; }")
    at(gx('jacket') - 0.8); shot('proof-jacket')                     # the jacket selected: front to the camera
    mk = page.evaluate("() => { const m = __suds.view.area.group.userData.mick, s = __suds.view.screen(m.position.x, 1.35, -0.4); return [s.x, s.y]; }")
    W, H = (390, 844) if UP else (844, 390); cx, cy = mk; w, h = (240, 170) if not UP else (200, 170)
    clip = {'x': max(0, min(W - w, cx - w / 2)), 'y': max(0, min(H - h, cy - h / 2 - 20)), 'width': w, 'height': h}
    shot('proof-mick', clip)                                          # Mick close-up: both hands on the counter
    for gid in ('foam',): at(gx(gid) - 0.8); page.keyboard.press('KeyE'); page.wait_for_timeout(700)
    at(gx('bandage') - 0.8); shot('proof-foam')                       # the foam finger held up on her back hand
    b.close()
for n, im in shots.items(): im.save(os.path.join(OUT, n + '.png'))
print('shots', sorted(shots), 'errors', errs[:2])
