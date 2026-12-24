# The DOOR: walk Suds into the door at the end of Spin Street (street won), contact sheet every 0.2 s through the door, the dark, and out of the next street's door; plus a still of a shut door (a wave still on).
#   py -3 brawler/tests/doorfilm.py <out folder> [local|url]   (UP=1 upright)
import io, sys, os, http.server, functools, socket, threading
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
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
    page.goto(BASE + '?autostart=story&intro=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    page.evaluate("() => { const g = __suds.g, p = g.players[0]; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; p.hp = 9999; p.x = __suds.core.AREAS[g.area].length - 4.5; p.z = 2; p.face = 1; }")
    page.wait_for_timeout(1200); ims = []; shot = lambda: ims.append(Image.open(io.BytesIO(page.screenshot())))
    shot()   # the open door, the arrow
    page.keyboard.down('KeyD')
    for i in range(24): page.wait_for_timeout(170); shot()
    page.keyboard.up('KeyD'); page.wait_for_timeout(1200)
    page.evaluate("() => { const g = __suds.g, p = g.players[0]; g.lock = {lo: 0, hi: 99, to: 9}; const f = __suds.core.spawnForTest(g, 'baker', p.x - 6, p.z); f.frozen = true; p.x = __suds.core.AREAS[g.area].length - 3.5; }")
    page.wait_for_timeout(1500); shut = Image.open(io.BytesIO(page.screenshot())); area = page.evaluate('() => __suds.g.area'); b.close()
k = 0.4; tw, th = int(VW * k), int(VH * k); cols = 5 if VW > VH else 9; rows = (len(ims) + cols - 1) // cols; sh = Image.new('RGB', (tw * cols, th * rows))
for i, im in enumerate(ims): sh.paste(im.resize((tw, th)), ((i % cols) * tw, (i // cols) * th))
sh.save(os.path.join(OUT, 'door-sequence.png')); shut.save(os.path.join(OUT, 'door-shut.png')); print('area after', area, 'errors', errs[:2])
