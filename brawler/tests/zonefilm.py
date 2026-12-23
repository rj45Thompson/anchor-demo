# Film THE ZONE: ?demo=zone (full meter, three foes, the special, every button in a chain). 844x390 or 390x844 (UP=1). Video + a contact sheet + the numbers.
#   py -3 brawler/tests/zonefilm.py <out folder> [local|url]
import io, sys, os, glob, http.server, functools, socket, threading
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
    b = pw.chromium.launch(channel='chrome'); ctx = b.new_context(viewport={'width': VW, 'height': VH}, is_mobile=True, has_touch=True, record_video_dir=OUT, record_video_size={'width': VW, 'height': VH})
    page = ctx.new_page(); page.on('pageerror', lambda e: errs.append(str(e))); page.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    page.goto(BASE + '?demo=zone&intro=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000)
    page.evaluate("() => { window.__z = {on: 0, off: 0, hits: 0, combos: [], hp0: __suds.g.players[0].hp, minhp: 1e9, chain: 0, heldIn: 0, heldOut: 0, heldNear: 0, heldFar: 0, noHeld: 0, endedAfter: 0, ended: 0}; setInterval(() => { const g = __suds.g, p = g.players[0]; if (g.zone) { window.__z.on++; { const hf = g.fighters.find((o) => o.id === g.zone.held); if (hf) { const sx = __suds.view.screen(hf.x, 1, hf.z).x / innerWidth, hx = __suds.view.screen(p.x, 1, p.z).x / innerWidth; (sx > 0.01 && sx < 0.99 && hx > 0.01 && hx < 0.99) ? window.__z.heldIn++ : window.__z.heldOut++; (Math.abs(hf.x - p.x) <= 0.95 && (hf.x - p.x) * p.face > 0) ? window.__z.heldNear++ : window.__z.heldFar++; } else window.__z.noHeld++; } window.__z.chain = Math.max(window.__z.chain, g.zone.chain.length); window.__z.hits = Math.max(window.__z.hits, g.zone.hits); window.__z.combos = Math.max(window.__z.combos.length, g.zone.combos) && new Array(g.zone.combos).fill(1); } else if (window.__z.on) window.__z.off++; window.__z.minhp = Math.min(window.__z.minhp, p.hp); }, 16); }")
    ims = []
    for i in range(56):
        page.wait_for_timeout(250); ims.append(Image.open(io.BytesIO(page.screenshot())))
    z = page.evaluate('() => window.__z'); b.close()
print('zone numbers', {k: (len(v) if isinstance(v, list) else v) for k, v in z.items()}); print('errors', errs[:3]); print(glob.glob(os.path.join(OUT, '*.webm')))
k = 0.45; tw, th = int(VW * k), int(VH * k); cols = 6 if VW > VH else 12; n = len(ims); rows = (n + cols - 1) // cols; sh = Image.new('RGB', (tw * cols, th * rows))
for i, im in enumerate(ims): d = ImageDraw.Draw(im); sh.paste(im.resize((tw, th)), ((i % cols) * tw, (i // cols) * th))
sh.save(os.path.join(OUT, 'zonesheet.png'))
