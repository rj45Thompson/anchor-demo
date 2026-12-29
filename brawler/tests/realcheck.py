# real-view bone check, no video: ten turns by keyboard (chest direction from bones vs the rules' side) + single stills of the turn kick (wind-up, hit, end) both ways.
#   py -3 brawler/tests/realcheck.py <tree root> <out folder>     (run through turn.mjs)
import sys, os, io, http.server, functools, socket, threading, math
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
ROOT = os.path.abspath(sys.argv[1]); OUT = os.path.abspath(sys.argv[2]); os.makedirs(OUT, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start()
bad = 0
def check(c, w):
    global bad
    if not c: bad += 1
    print(('ok   ' if c else 'FAIL ') + w, flush=True)
MEASURE = """() => { const S = __suds, g = S.g, p = g.players[0], pu = S.view.puppets.get(p.id), B = pu.actor.bones; pu.root.updateMatrixWorld(true);
  const w = (n) => B[n].getWorldPosition(new B[n].position.constructor());
  const L = w('LeftUpLeg'), R = w('RightUpLeg'), sL = w('LeftArm'), sR = w('RightArm');
  const sx = (R.x - L.x) + (sR.x - sL.x), sz = (R.z - L.z) + (sR.z - sL.z); const m = Math.atan2(sz, -sx);
  const want = p.face > 0 ? Math.PI / 2 : -Math.PI / 2; const d = Math.abs(Math.atan2(Math.sin(m - want), Math.cos(m - want)));
  const lf = w('LeftFoot'), rf = w('RightFoot');
  return {face: p.face, state: p.state, move: p.move, t: p.t, off: d * 180 / Math.PI, drawn: pu.yaw, wanted: pu.wanted, why: p.faceWhy, fixes: (S.view.facingFixes || []).length, fixmsg: (S.view.facingFixes || []).slice(-2), m: m * 180 / Math.PI, x: p.x, lf: [lf.x, lf.y, lf.z], rf: [rf.x, rf.y, rf.z]}; }"""
SETUP = "([side]) => { const g = __suds.g, C = __suds.core, p = g.players[0]; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.fighters = [p]; p.hp = 1e9; p.inv = 0; p.x = 22; p.z = 2.2; p.face = side; p.state = 'idle'; p.move = null; }"
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); ctx = b.new_context(viewport={'width': 844, 'height': 390}, device_scale_factor=2, is_mobile=True, has_touch=True); page = ctx.new_page(); errs = []
    page.on('pageerror', lambda e: errs.append(str(e))); page.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    page.goto(f'http://127.0.0.1:{PORT}/brawler/index.html?autostart=story'); page.wait_for_timeout(2500)
    for _ in range(3):
        try: page.click('text=SKIP', timeout=800)
        except Exception: pass
    page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=60000); page.wait_for_timeout(1500)
    page.evaluate(SETUP, [1]); page.evaluate("() => { const v = __suds.view; window.__fx = []; v.facingFixes = []; v.facingFixes.push = (m) => { window.__fx.push(m + ' | ' + new Error().stack.split('\\n').slice(2,4).join(' ')); }; }"); page.wait_for_timeout(300)
    worst = 0
    for i in range(10):
        key = 'KeyA' if i % 2 == 0 else 'KeyD'; other = 'KeyD' if key == 'KeyA' else 'KeyA'
        page.keyboard.up(other); page.keyboard.down(key); page.wait_for_timeout(700)
        r = page.evaluate(MEASURE); worst = max(worst, r['off'])
        print(f"turn {i+1} ({key[-1]}): face {r['face']:+d} {r['state']} chest {r['off']:.0f} deg off (bones yaw {r['m']:.0f}) fixes {r['fixes']}", flush=True)
    page.keyboard.up('KeyA'); page.keyboard.up('KeyD')
    check(worst < 45, f'ten turns: bones always on the rules side, worst {worst:.0f} deg')
    for fc in (1, -1, 1, -1):   # plain standing idle, no knockdown: the stance itself
        page.evaluate("([fc]) => { const p = __suds.g.players[0]; p.face = fc; p.state = 'idle'; }", [fc]); page.wait_for_timeout(1800); r = page.evaluate(MEASURE); print(f"idle face {fc:+d}: chest {r['off']:.0f} deg off ({r['state']})", flush=True)
    # five knockdowns
    kw = 0
    for k in range(5):
        page.evaluate("([k]) => { const g = __suds.g, C = __suds.core, p = g.players[0]; p.state = 'idle'; p.x = 14 + k * 3; p.face = k % 2 ? 1 : -1; C.damage(g, p, 5, k % 2 ? -1 : 1, 6 + k * 1.5, true, null); }", [k])
        for _ in range(60):
            page.wait_for_timeout(100)
            if page.evaluate("() => __suds.g.players[0].state") not in ('down', 'getup', 'hurt'): break
        page.wait_for_timeout(700); r0 = page.evaluate(MEASURE); page.wait_for_timeout(2000); r = page.evaluate(MEASURE); kw = max(kw, r['off']); print(f"   at +0.7 s {r0['off']:.0f} deg, at +2.7 s {r['off']:.0f} deg", flush=True); print(f"knockdown {k+1}: face {r['face']:+d} chest {r['off']:.0f} deg off drawn {r['drawn']:.2f} wanted {r['wanted']} why {r['why']}", flush=True)
    check(kw < 90, f'five knockdowns: worst {kw:.0f} deg'); worst = max(worst, kw)
    # turn kick stills
    for side in (1, -1):
        page.evaluate(SETUP, [side]); page.wait_for_timeout(400)
        page.evaluate("([side]) => { const g = __suds.g, C = __suds.core, p = g.players[0]; const f = C.spawnForTest(g, 'pigeon', p.x - side * 0.55, p.z); f.hp = f.max = 1000; f.think = 1e9; f.face = side; window.__ff = f; const d = 0.9; clearInterval(window.__pin); window.__pin = setInterval(() => { const p = g.players[0]; if (f.state !== 'hurt' && f.state !== 'down') { f.x = p.x - side * d; f.z = p.z; f.vx = 0; if (f.state === 'walk') f.state = 'idle'; } }, 4); }", [side])
        fwd = 'KeyD' if side > 0 else 'KeyA'; back = 'KeyA' if side > 0 else 'KeyD'
        page.keyboard.down(fwd); page.wait_for_timeout(80); page.keyboard.up(fwd); page.keyboard.down(back); page.keyboard.down('KeyK')
        shots = {}; rows = []; foe0 = None
        for _ in range(60):
            r = page.evaluate(MEASURE); page.evaluate("() => { const f = window.__ff; if (f.state === 'walk') { f.state = 'idle'; f.vx = 0; } }"); fx = page.evaluate("() => [__suds.g.players[0].x, window.__ff.x, window.__ff.state, window.__ff.hp]"); rows.append((r, fx)); 
            if r['move'] == 'turnkick' and 0.30 <= r['t'] <= 0.44 and 'dist' not in dir(): print('   hit window: hero x %.2f foe x %.2f foe hp %s state %s' % (fx[0], fx[1], fx[3], fx[2]), flush=True)
            if r['move'] == 'turnkick':
                u = r['t']; tag = 'windup' if u < 0.30 else ('hit' if u < 0.44 else 'end')
                if tag not in shots:
                    a = page.evaluate("() => { const p = __suds.g.players[0]; const s = __suds.view.screen(p.x, 1.0, p.z); return [s.x, s.y]; }"); im = Image.open(io.BytesIO(page.screenshot(type='jpeg', quality=88))); x, y = int(a[0] * 2), int(a[1] * 2)
                    c = im.crop((max(0, x - 260), max(0, y - 300), x + 260, y + 200)).resize((520, 500)); ImageDraw.Draw(c).text((4, 4), f"turnkick {tag} t={u:.2f} face {r['face']:+d} side {side:+d}", fill=(255, 255, 0)); shots[tag] = c
            if r['move'] != 'turnkick' and shots and r['t'] > 0.6: break
            page.keyboard.up('KeyK') if len(shots) else None
            page.wait_for_timeout(5)
        page.keyboard.up(back); page.keyboard.up('KeyK'); page.evaluate('() => clearInterval(window.__pin)')
        tk = [r for r, _ in rows if r['move'] == 'turnkick']
        check(len(tk) > 3, f'side {side:+d}: the turn kick started ({len(tk)} frames), stills {sorted(shots)}')
        if len(tk) > 3:
            hitrows = [r for r in tk if 0.30 <= r['t'] <= 0.44]
            dr = lambda key: max((math.dist(a[key], b[key]) for a, b in zip(tk, tk[1:])), default=0)
            # standing foot = the one whose height stays lowest; drift of x,z of the lower foot during hit window
            low = lambda r: ('lf' if r['lf'][1] < r['rf'][1] else 'rf')
            dr_xz = lambda rs, k: math.hypot(rs[-1][k][0] - rs[0][k][0], rs[-1][k][2] - rs[0][k][2]) if len(rs) > 1 else 0
            lk = low(hitrows[0]) if hitrows else 'lf'
            print(f"  side {side:+d}: facing during: first {tk[0]['face']:+d} last {tk[-1]['face']:+d}; standing foot ({lk}) drift in hit window {dr_xz(hitrows, lk):.2f} m; foe state at end {rows[-1][1][2]} hp {rows[-1][1][3]:.0f} (was 1000)", flush=True)
        if shots:
            row = Image.new('RGB', (520 * len(shots), 500)); [row.paste(shots[k], (i * 520, 0)) for i, k in enumerate([t for t in ('windup', 'hit', 'end') if t in shots])]; row.save(os.path.join(OUT, f'turnkick_{"right" if side > 0 else "left"}.jpg'), quality=88)
    print('FACINGFIX lines:', page.evaluate('() => window.__fx'), flush=True)
    check(not errs, 'no page errors ' + ' | '.join(errs[:3]))
    b.close()
print('BAD', bad); sys.exit(1 if bad else 0)
