# rows of stills (every 60 ms, single pictures, no video) per hit and foe kind.  py -3 brawler/tests/hitrows.py <out folder> [brawler root] [moves comma list] [kinds comma list]
# time is driven by playwright's fake clock, so every row is the same 60 ms steps.
import io, sys, os, http.server, functools, socket, threading, json
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True)
ROOT = os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
MOVES = (sys.argv[3] if len(sys.argv) > 3 else 'jab,upper,kick,finisher').split(','); KINDS = (sys.argv[4] if len(sys.argv) > 4 else 'pigeon,baker,presser').split(',')
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{PORT}/brawler/'
SET = """([kind, move]) => { const g = __suds.g, C = __suds.core, p = g.players[0]; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; f.away = true; }); g.spawnT = 1e9;
  const x = 20; C.enterArea(g, 'spin', x); p.x = x; p.z = 2.2; p.face = 1; p.hp = 1e9; p.inv = 0; p.state = 'idle';
  const f = C.spawnForTest(g, kind, x + 1.1, 2.2); f.face = -1; f.state = 'idle'; f.think = 1e9; f.hp = f.max = 1e9; window.__f = f;
  if (move === 'finisher' || /kill$/.test(move)) f.hp = 1; move = move.replace(/kill$/, '');
  g.hitstop = 0; p.buffer = {k: 'move', move: move === 'finisher' ? 'cross' : move, t: 0.5, dir: 1, dx: 0}; }"""
N = int(os.environ.get('HITN', 8)); STEP = int(os.environ.get('HITSTEP', 60)); FULL = bool(os.environ.get('HITFULL')); W, H = 300, 130
rows = []
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu']); ctx = b.new_context(viewport={'width': int(os.environ.get('HITW', 844)), 'height': int(os.environ.get('HITH', 390))}, is_mobile=True, has_touch=True); page = ctx.new_page()
    page.clock.install(time=0); page.clock.pause_at(100); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(BASE + '?autostart=story&intro=0&cloth=0' + os.environ.get('HITQ', ''))
    for _ in range(400):
        page.clock.run_for(100)
        if page.evaluate("() => typeof __suds !== 'undefined' && __suds.mode === 'play'"): break
    page.clock.run_for(1500)
    page.add_style_tag(content='#hud,#touch,#pads,#trail,#says,#banner,#helpline,#keyhints,#prompt{visibility:hidden!important}')
    for move in MOVES:
        for kind in KINDS:
            page.evaluate(SET, [kind, move]); page.clock.run_for(120)
            # zoom the picture on the foe: crop around the middle of the screen
            tiles = []
            for i in range(N):
                cx, cy = page.evaluate("() => { const f = window.__f, c = __suds.view.cam, v = new c.position.constructor(f.x, f.y + 1.1, f.z).project(c); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }"); cx = max(190, min(844 - 190, cx)); cy = max(125, min(390 - 125, cy))
                if FULL: cx, cy = 422, 195; sx = page.evaluate("() => { const f = window.__f, c = __suds.view.cam, v = new c.position.constructor(f.x, 1, f.z).project(c); return [+f.x.toFixed(2), +f.y.toFixed(2), +v.x.toFixed(2)]; }"); print(move, kind, i, sx, page.evaluate("() => { const v = __suds.view; return [v.touch, v.tz, +v.camX.toFixed(2), v.zoom, v.free, !!v.shot, !!v.close]; }"))   # the picture follows the foe
                if os.environ.get('HITDBG'): print(i, page.evaluate("() => { const p = __suds.view.puppets.get(window.__f.id); return p && p.hr ? [p.hr.t.toFixed(3), p.hr.plan.group, p.hr.plan.arms, p.noGuard] : null; }"))
                tiles.append(Image.open(io.BytesIO(page.screenshot())).convert('RGB').crop((int(cx - 190), int(cy - 125), int(cx + 190), int(cy + 125))).resize((W, int(W * 250 / 380))))
                page.clock.run_for(STEP)
            row = Image.new('RGB', (W * 4, tiles[0].size[1] * 2 + 18), (20, 20, 20)); d = ImageDraw.Draw(row); d.text((4, 2), f'{move} on {kind}  (60 ms per picture)', fill=(255, 255, 255))
            for i, t in enumerate(tiles): row.paste(t, ((i % 4) * W, 16 + (i // 4) * t.size[1]))
            rows.append(row)
    b.close()
sheet = Image.new('RGB', (rows[0].size[0], sum(r.size[1] for r in rows))); y = 0
for r in rows: sheet.paste(r, (0, y)); y += r.size[1]
sheet.save(os.path.join(OUT, 'rows.png')); print('ok', errs[:3])
