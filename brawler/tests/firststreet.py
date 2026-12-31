# The whole first street with real touches, upright and on its side: walk in, meet the Rat, the Enforcer and the Butcher one after the other, answer each the way the game says, walk past the doors with a foe near.
#   py -3 brawler/tests/firststreet.py <out folder> [whole: with the two groups of five]        sheet.png (stills), numbers, exit 1 if something is missing
import http.server, functools, io, os, socket, sys, threading
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as s: s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start()
STATE = """() => { const g = __suds.g, C = __suds.core, p = g.players[0], f = g.fighters.filter((o) => o.team === 1 && o.state !== 'ko').sort((a, b) => { const w = (o) => Math.abs(o.x - p.x) + Math.abs(o.z - p.z) - (o.state === 'held' ? 20 : 0) - (o.state === 'attack' && Math.abs(o.x - p.x) < 2.6 && o.t < (C.moveFor(o)?.b || 0) ? 9 : 0) - (o.open > 0 ? 3 : 0) + (['down', 'getup'].includes(o.state) ? 4 : 0); return w(a) - w(b); })[0], vis = (e) => !!e && !e.hidden && e.offsetParent !== null || (e && getComputedStyle(e).position === 'fixed' && !e.hidden && getComputedStyle(e).display !== 'none'); const pr = document.querySelector('#prompt'), hl = document.querySelector('#helpline');
  const box = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.right, r.top, r.bottom]; };
  return {t: g.t, hp: p.hp, x: p.x, z: p.z, face: p.face, st: p.state, held: p.held != null, sp: g.spawned, men: g.fighters.filter((o) => o.team === 1 && o.state !== 'ko').length, open: g.fighters.some((o) => o.open > 0), near: C.foeNear(g, p), wouldPlate: !!C.placeAt(g, p) || g.objects.some((o) => Math.hypot(o.x - p.x, (o.z - p.z) * 1.2) < 1.15), plate: vis(pr) ? pr.textContent : '', help: hl.classList.contains('on') ? hl.textContent : '', hb: box(hl), lit: [...document.querySelectorAll('#pads .lit, #stick.lit')].map((e) => e.dataset.pad || e.id), f: f && {id: f.id, kind: f.kind, x: f.x, z: f.z, st: f.state, mv: f.move, t: f.t, a: f.move ? C.moveFor(f)?.a : 0, b: f.move ? C.moveFor(f)?.b : 0, stag: f.stagger > 0, hp: f.hp}}; }"""
bad = 0; tiles = {}; WHOLE = 'whole' in sys.argv; groups = False
def check(c, what):
    global bad; bad += not c; print(('ok   ' if c else 'FAIL ') + what)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu', '--mute-audio'])
    for shape, (W, H) in {'upright': (390, 844), 'side': (844, 390)}.items():
        ctx = b.new_context(viewport={'width': W, 'height': H}, is_mobile=True, has_touch=True); page = ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
        page.goto(f'http://127.0.0.1:{PORT}/brawler/?autostart=story&intro=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000)
        cdp = ctx.new_cdp_session(page)
        def rect(sel): return page.evaluate("(s) => { const e = [...document.querySelectorAll(s)].find((q) => q.getBoundingClientRect().width > 8); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width]; }", sel)
        R = {k: rect(s) for k, s in {'stick': '#stick', 'punch': '[data-move=jab], [data-pad=punch]', 'block': '[data-pad=block]', 'grab': '[data-pad=grab]'}.items()}; prev = {}
        def touches(stick, pad):
            global_pts = {}
            if stick: r = R['stick']; global_pts[1] = (r[0] + stick[0] * r[2] * .42, r[1] + stick[1] * r[2] * .42)
            if pad: global_pts[2] = R[pad][:2]
            pts = lambda d: [{'x': x, 'y': y, 'id': i} for i, (x, y) in d.items()]
            new = [i for i in global_pts if i not in prev]; gone = [i for i in prev if i not in global_pts]
            if gone: cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': pts({i: p for i, p in prev.items() if i in gone})})   # the lifted ones are listed
            if new:
                if 1 in new and stick: cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': pts({**{i: p for i, p in prev.items() if i not in gone}, 1: tuple(R['stick'][:2])})})
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart' if new != [1] else 'touchMove', 'touchPoints': pts(global_pts)})
            elif global_pts: cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': pts(global_pts)})
            prev.clear(); prev.update(global_pts)
        shots = []; seen = {}; words = {}; platesNear = 0; would = 0; frames = 0; plateFree = set(); side = 0; tap = 0; lost = 0; hp = None; done = None; took = set()
        def shot(tag):
            if tag in took: return
            took.add(tag); im = Image.open(io.BytesIO(page.screenshot())); ImageDraw.Draw(im).text((6, H // 3 if H > W else 60), f'{shape} {tag}', fill='yellow'); shots.append(im)
        t0 = None
        while True:
            s = page.evaluate(STATE); frames += 1; t0 = s['t'] if t0 is None else t0; f = s['f']; now = s['t'] - t0
            if hp is not None: lost += max(0, hp - s['hp'])
            hp = s['hp']
            if s['near']: platesNear += bool(s['plate']); would += s['wouldPlate']
            elif s['plate']: plateFree.add(s['plate']); shot('plate, nobody near')
            if f and f['id'] not in seen: seen[f['id']] = f['kind']
            if f and s['help'] and s['lit'] and abs(f['x'] - s['x']) < 4.5: words.setdefault(f['kind'], (s['help'], s['lit'])); shot(f"{f['kind']} words"); hb = s['hb']; (hb[0] < 0 or hb[1] > W) and check(False, f'words outside the picture {hb}')
            if s['sp'] >= 3 and not f and done is None: done = now; WHOLE or page.evaluate("() => { __suds.g.spawned = __suds.core.AREAS.spin.total; __suds.g.spawnT = 1e9; }")   # the lessons are what is looked at here; the groups after them: groups.test.mjs
            if WHOLE and done is not None:   # the two groups of five, by touch
                if s['st'] == 'ko' or (s['sp'] >= 13 and not f) or now > 300: groups = s['st'] != 'ko' and s['sp'] >= 13 and not f; break
                if s['men'] >= 4: shot('a group')
                if s['men'] >= 3 and s['open']: shot('the answer pays')
            elif (done is not None and now > done + 5) or now > 150: break
            stick = None; pad = None
            if f:
                dx, dz = f['x'] - s['x'], f['z'] - s['z']; d = 1 if dx > 0 else -1; att = f['st'] == 'attack'; coming = att and .1 < f['t'] < f['b']; opened = f['stag'] or att and f['t'] >= f['b'] or f['st'] == 'hurt'; close = abs(dx) < 1.24 and abs(dz) < .55
                if not att: side = 0
                go = ((d if abs(dx) > 1.1 else 0), (1 if dz > .25 else -1 if dz < -.25 else 0)); hit = lambda k: k if frames - tap >= 3 else None
                if s['held']: pad = hit('punch')
                elif f['st'] in ('down', 'getup'): stick = None
                elif f['kind'] == 'pigeon': pad = 'block' if coming else hit('punch') if opened and close else None; stick = go if not att and not close else None
                elif f['kind'] == 'presser': pad = 'block' if coming else hit('grab') if abs(dx) < 1.2 and abs(dz) < .5 and not att else None; stick = go if not att and not pad else None
                elif coming and abs(dz) < 1.15: side = side or (-1 if s['z'] > 2.1 else 1); stick = (0, side); shot('baker step aside')
                elif opened: pad = hit('punch') if close else None; stick = None if close else go
                elif not att and not close: stick = go
                if pad in ('punch', 'grab'): tap = frames
                if s['st'] == 'block': shot(f"{f['kind']} blocked")
                if s['held']: shot('presser grabbed')
                if att and f['t'] > .25: shot(f"{f['kind']} strikes")
            elif s['sp'] < 3: tx = 14.2 if s['sp'] == 1 else 22; stick = ((1 if s['x'] < tx - .3 else -1 if s['x'] > tx + .3 else 0), -1 if s['z'] > 1.0 else 0)
            else: tx = 25.4 if s['x'] > 18 else 14.2; stick = ((1 if s['x'] < tx - .3 else -1 if s['x'] > tx + .3 else 0), -1 if s['z'] > 1.0 else 0)
            if stick == (0, 0): stick = None
            touches(stick, pad); page.wait_for_timeout(30)
            if pad in ('punch', 'grab'): touches(stick, None)
        touches(None, None); print(shape, 'steps', frames, 'secs', round(now), 'done', done and round(done), 'health lost', round(lost), 'foes', list(seen.values())[:4], 'words', words, 'plates with a foe near', platesNear, '(the old rule:', would, ') plates alone', plateFree, 'errors', errs[:3])
        check(list(seen.values())[:3] == ['pigeon', 'presser', 'baker'], f'{shape}: rat, enforcer, butcher'); check(done is not None, f'{shape}: all three beaten by touch'); check(set(words) >= {'pigeon', 'presser', 'baker'}, f'{shape}: each had his words and a lit control'); check(platesNear == 0 and would > 0, f'{shape}: no plate with a foe near'); check(bool(plateFree), f'{shape}: a plate when alone'); check(not errs, f'{shape}: no page errors'); WHOLE and check(groups, f'{shape}: both groups beaten by touch, after {now:.0f} s with {hp:.0f} health left'); check(WHOLE or lost < 60, f'{shape}: answered right, the street costs less than half a bar')
        tiles[shape] = shots; ctx.close()
    b.close()
for shape, sh in tiles.items():
    w, h = sh[0].size; n = 6 if h > w else 3; im = Image.new('RGB', (w * n, h * -(-len(sh) // n)))
    for i, t in enumerate(sh): im.paste(t, ((i % n) * w, (i // n) * h))
    im.save(f'{OUT}/street_{shape}.png')
sys.stdout.flush(); os._exit(1 if bad else 0)
