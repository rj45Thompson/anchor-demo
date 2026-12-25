# Mick's Odd Goods: the shop from the door, then buy every good in turn (E on the good), and stills of the gear on the body in motion. py -3 brawler/tests/shopfilm.py <out folder> [local|url] (UP=1 upright)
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
    page.wait_for_timeout(1800); shots = {}; shot = lambda n: shots.__setitem__(n, Image.open(io.BytesIO(page.screenshot())))
    shot('01-shop')
    for i, gid in enumerate(['knuckles', 'boots', 'jacket', 'bandage', 'soup', 'chicken', 'foam']):
        x = page.evaluate("(id) => __suds.core.AREAS.oddshop.goods.find(g => g[0] === id)[1]", gid)
        page.evaluate("(x) => { const p = __suds.g.players[0]; p.x = x; p.z = 1.2; p.face = 1; }", x); page.wait_for_timeout(500)
        if gid in ('knuckles', 'chicken'): shot(f'02-near-{gid}')
        page.keyboard.press('KeyE'); page.wait_for_timeout(500)
        if gid in ('knuckles', 'foam'): shot(f'03-bought-{gid}')
    page.evaluate("() => { const g = __suds.g, p = g.players[0]; p.x = 8.8; p.z = 2.2; p.face = 1; }"); page.wait_for_timeout(400)
    for k in ('KeyU', 'KeyK'):
        page.keyboard.down(k); page.wait_for_timeout(110); page.keyboard.up(k); page.wait_for_timeout(120); shot('04-swing-' + k)
    st = page.evaluate("() => { const p = __suds.g.players[0]; return [p.gear, p.stats.punch, p.stats.kick, p.stats.defence, __suds.g.money]; }"); b.close()
for n, im in shots.items(): im.save(os.path.join(OUT, n + '.png'))
print('gear/stats/money', st, 'errors', errs[:2], 'shots', sorted(shots))
