# Does a foe read when he is only 60 px tall? Every street, three places, every kind that walks there: the picture is scaled until the foe is 60 px high, then along his outline the pixel just inside is
# compared with the pixel round him, and that one with the next ones (his back light lies there): the strongest step an eye meets on its way out of him counts, as in WCAG (light + .05) / (dark + .05). The middle value of the outline has to be over 2.5 : 1 (3 is the wish; an even line all round gives 3.7 and looks like a sticker up close).
#   py -3 brawler/tests/foeedge.py <out folder> [?query added to the page] [portrait]      sheet.png, table; exit 1 if a street is under 2.5
import io, sys, os, http.server, functools, socket, threading, base64
import numpy as np
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
from scipy import ndimage
OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True); Q_ = sys.argv[2] if len(sys.argv) > 2 else ('&edge=0' if OUT.endswith('edge0') else ''); TALL = 'portrait' in sys.argv
ROOT = os.environ.get('ROOT') or os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start()
STREETS = [('spin', ['pigeon', 'presser', 'baker'], [8, 20, 33]), ('yards', ['pigeon', 'bigcoo'], [10, 26, 44]), ('market', ['baker', 'pigeon', 'crumb'], [10, 28, 48]), ('ledger', ['karate', 'baker', 'auditor'], [10, 28, 46]), ('tower', ['presser', 'karate', 'starch'], [8, 20, 34])]
SET = """([area, kind, x, fresh]) => { const g = __suds.g, C = __suds.core, p = g.players[0]; g.spawnT = 1e9; g.spawned = 99; g.beaten = ['bigcoo', 'crumb', 'auditor', 'starch'];
  if (fresh) C.enterArea(g, area, x); g.fighters = g.fighters.filter((f) => f.team !== 1); g.objects = []; g.coins = []; g.lock = null; g.bossOut = false; g.spawnT = 1e9; p.x = x; p.z = 2.2; p.face = 1; p.hp = 1e9; const f = C.spawnForTest(g, kind, x + 2.4, 2.2); f.hp = f.max = 1e9; f.frozen = true; f.face = -1; window.__f = f; }"""
GRAB = """() => new Promise((ok) => requestAnimationFrame(() => { const V = __suds.view, r = V.r, s = V.scene, p = V.puppets.get(__f.id), T = window.THREE; const url = () => r.domElement.toDataURL('image/png');
  r.render(s, V.cam); const pic = url(); const was = []; s.children.forEach((c) => { was.push([c, c.visible]); if (c !== p.root) c.visible = false; }); const kids = [p.shadow, ...p.mirror]; p.root.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh) kids.push(o); }); kids.forEach((k) => { was.push([k, k.visible]); k.visible = false; });
  const bg = s.background, fog = s.fog, m = new T.MeshBasicMaterial({color: 0xffffff}); if ('skinning' in m) m.skinning = true; s.background = new T.Color(0); s.fog = null; s.overrideMaterial = m; r.render(s, V.cam); s.overrideMaterial = null; const mask = url(); s.background = bg; s.fog = fog; was.forEach(([c, v]) => { c.visible = v; }); ok([pic, mask]); }))"""
def img(u): return Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGB')
lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
def lum(im): a = lin(np.asarray(im).astype(float) / 255); return a @ [.2126, .7152, .0722]
def contrast(pic, mask):
    m = np.asarray(mask.convert('L')) > 127; lab, n = ndimage.label(m); 
    if not n: return None
    ys, xs = np.where(m); h = ys.max() - ys.min() + 1; k = 60 / h; size = (round(pic.width * k), round(pic.height * k)); P = pic.resize(size, Image.LANCZOS); M = np.asarray(mask.convert('L').resize(size, Image.BOX)).astype(float) / 255; L = lum(P)
    inn = M > .6; out = M < .05; edge = inn & ~ndimage.binary_erosion(inn); r = []; dist = ndimage.distance_transform_edt(~inn); ring1 = (dist > 0) & (dist <= 1.5); ring2 = (dist > 1.5) & (dist <= 4)
    for y, x in zip(*np.where(edge)):
        y0, x0 = max(0, y - 2), max(0, x - 2); o = out[y0:y + 3, x0:x + 3]
        if o.sum() < 2: continue
        a = L[y, x]; near, far = [L[y1:y + 5, x1:x + 5][ring[y1:y + 5, x1:x + 5]] for ring in (ring1, ring2) for y1, x1 in [(max(0, y - 4), max(0, x - 4))]]
        if not len(near) or not len(far): continue
        b, c = near.mean(), far.mean(); q = lambda u, v: (max(u, v) + .05) / (min(u, v) + .05); r.append(max(q(a, b), q(b, c)))
    r = np.array(r); cx, cy = (xs.min() + xs.max()) / 2 * k, (ys.min() + ys.max()) / 2 * k
    return float(np.median(r)), float((r >= 3).mean()), h, P.crop((int(cx - 50), int(cy - 40), int(cx + 50), int(cy + 40)))
rows, tiles = [], []
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu', '--mute-audio'])
    page = b.new_context(viewport={'width': 390, 'height': 844} if TALL else {'width': 844, 'height': 390}, is_mobile=True, has_touch=True).new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(f'http://127.0.0.1:{PORT}/brawler/?autostart=story&intro=0{Q_}'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(9000)
    for area, kinds, xs in STREETS:
        for i, x in enumerate(xs):
            for j, kind in enumerate(kinds):
                page.evaluate(SET, [area, kind, x, j == 0]); page.wait_for_timeout(1500 if j == 0 else 700)
                pic, mask = map(img, page.evaluate(GRAB)); c = contrast(pic, mask)
                if not c: print('not seen', area, kind, x); continue
                rows.append((area, kind, x, c[0], c[1], c[2])); t = c[3].resize((300, 240), Image.LANCZOS); ImageDraw.Draw(t).text((3, 2), f'{area} {kind} {x}: {c[0]:.1f}', fill='yellow'); tiles.append((area, t))
                if x == xs[1]: pic.save(f'{OUT}/{area}_{kind}.png')
    print('errors', errs[:3]); b.close()
W = 9; sheet = Image.new('RGB', (300 * W, 240 * 5))
for r, (area, _, _) in enumerate(STREETS):
    for c, t in enumerate([t for a, t in tiles if a == area][:W]): sheet.paste(t, (c * 300, r * 240))
sheet.save(f'{OUT}/sheet.png'); bad = 0
for area, kinds, xs in STREETS:
    for kind in kinds:
        q = [r for r in rows if r[0] == area and r[1] == kind]; w = min(q, key=lambda r: r[3]); bad += w[3] < 2.5
        print(f"{'ok  ' if w[3] >= 2.5 else 'FAIL'} {area:7}{kind:8} worst x={w[2]:<3} outline {w[3]:.2f} : 1, {100 * w[4]:.0f}% of it over 3 (all: {' '.join(f'{r[3]:.1f}' for r in q)}; {w[5]} px tall)")
sys.stdout.flush(); os._exit(1 if bad else 0)
