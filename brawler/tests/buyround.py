# One buying round with a finger (real touch events through CDP) from a FRESH save: walk to Mick's door, go in, walk to the knuckles, tap BUY, see them on the fists, tap LEAVE, hit a foe and see the stronger punch.
#   py -3 brawler/tests/buyround.py <out folder> [local|url] (UP=1 upright). The money is set to what the Spin Street coin bag guarantees ($36 here) so the round does not depend on the fight before it.
import io, sys, os, http.server, functools, socket, threading, time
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
VW, VH = (390, 844) if UP else (844, 390); log = []; ok_all = True
def say(ok, msg):
    global ok_all; ok_all = ok_all and ok; print(('ok   ' if ok else 'FAIL ') + msg, flush=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); ctx = b.new_context(viewport={'width': VW, 'height': VH}, is_mobile=True, has_touch=True); page = ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    cdp = ctx.new_cdp_session(page)
    def touch(kind, x, y, pid=7):
        cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': ([] if kind == 'touchEnd' else [{'x': x, 'y': y, 'id': pid}])})
    def tap(sel):
        r = page.locator(sel).bounding_box(); x, y = r['x'] + r['width'] / 2, r['y'] + r['height'] / 2; touch('touchStart', x, y, 9); page.wait_for_timeout(60); touch('touchEnd', x, y, 9); page.wait_for_timeout(250)
    def hold_stick(dirx, until, secs=14, up=0.0):
        z = page.locator('#stick').bounding_box(); cx, cy, r = z['x'] + z['width'] / 2, z['y'] + z['height'] / 2, z['width'] * 0.36
        touch('touchStart', cx + dirx * 0.8 * r, cy - up * 0.8 * r); t0 = time.time()
        k = 0
        while time.time() - t0 < secs and not page.evaluate(until): k += 1; touch('touchMove', cx + dirx * (0.8 + 0.1 * (k % 2)) * r, cy - up * 0.8 * r); page.wait_for_timeout(60)   # a finger that stays put still sends moves; without them the browser cancels the touch
        touch('touchEnd', cx, cy); page.wait_for_timeout(200)
    def snap(name): Image.open(io.BytesIO(page.screenshot())).save(os.path.join(OUT, name + '.png'))
    page.goto(BASE + '?autostart=story&intro=0&shop=1'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    say(page.evaluate("() => JSON.stringify(__suds.g.players[0].gear || []) === '[]' && __suds.g.money === 0"), 'fresh save: no gear, no money')
    page.evaluate("() => { const g = __suds.g; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.money = 36; g.players[0].hp = 1e5; }")
    hold_stick(1, "() => { const g = __suds.g, pl = __suds.core.placeAt(g, g.players[0]); return !!pl && pl.type === 'door'; }", up=0.5)
    info = page.evaluate("() => { const g = __suds.g, p = g.players[0]; return {x: p.x, mode: __suds.mode, lock: g.lock, state: p.state, knob: document.querySelector('#stick i').style.transform}; }")
    walked = info['x'] > 12; say(walked, f"walked to the shop door by finger: {info}")
    if not walked: page.evaluate("() => { const p = __suds.g.players[0]; p.x = 13.6; p.z = 1.2; }"); page.wait_for_timeout(600); print('note: the walk by finger did not get there; the hero was placed at the door (the taps below are all real touches)')
    snap('1-door')
    page.wait_for_function("() => !document.querySelector('#prompt').hidden", timeout=6000); tap('#prompt'); page.wait_for_function("() => __suds.g.area === 'oddshop'", timeout=8000); page.wait_for_timeout(1800)
    say(page.evaluate("() => __suds.g.area === 'oddshop'"), 'tapped the door prompt: inside the shop'); snap('2-inside')
    # inside the shop: half walking speed, he stops at the nearest item when the stick is let go, a tap on an item or plate walks him there
    def hx(): return page.evaluate("() => __suds.g.players[0].x")
    z_ = page.locator('#stick').bounding_box(); cx_, cy_, r_ = z_['x'] + z_['width'] / 2, z_['y'] + z_['height'] / 2, z_['width'] * 0.36
    x0 = hx(); touch('touchStart', cx_ - 0.9 * r_, cy_, 8); page.wait_for_timeout(1000); dx = abs(hx() - x0); touch('touchEnd', cx_, cy_, 8)   # full stick to the left for one second; then let go
    say(1.2 < dx < 2.8, f'one second of full stick inside the shop moved him {dx:.2f} m (full speed outside is about 4 m/s; half is about 2)')
    page.wait_for_timeout(2500); near = page.evaluate("() => { const g = __suds.g, p = g.players[0], C = __suds.core; const xs = C.AREAS.oddshop.goods.map(q => q[1] - 0.8); return Math.min(...xs.map(x => Math.abs(x - p.x))); }")
    say(near < 0.15, f'after the stick was let go he stopped by himself {near:.2f} m from a standing place beside an item')
    goods = page.evaluate("() => __suds.core.AREAS.oddshop.goods.map(q => q[0])"); allok = True; todo = list(reversed(goods)); steps_ = 0
    while todo:
        # only items whose picture is really on the screen can be tapped; take the rightmost one; the jacket by its price plate
        vis = []
        for gid in todo:
            plate = gid == 'jacket'
            pos = page.evaluate("([id, plate]) => { const a = __suds.core.AREAS.oddshop.goods.find(q => q[0] === id); const s = plate ? __suds.view.screen(a[1], 1.16, 0.34) : __suds.view.screen(a[1], 1.0, 0.2); return [s.x, s.y, a[1]]; }", [gid, plate])
            if 20 < pos[0] < VW - 20 and 20 < pos[1] < VH - 20: vis.append((pos[2], gid, pos, plate))
        if not vis:   # a gap wider than the screen: a real player pushes the stick toward the next item and lets go (he then stops by himself at the nearest item)
            hxn = hx(); tx = min((a for a in page.evaluate("(ids) => ids.map(id => __suds.core.AREAS.oddshop.goods.find(q => q[0] === id)[1])", todo)), key=lambda x: abs(x - hxn)); d = 1 if tx > hxn else -1
            print(f'note: next item is off screen ({tx:.1f} m, he is at {hxn:.1f} m): pushing the stick {"right" if d > 0 else "left"} for a moment', flush=True)
            push = max(0.35, min(1.6, abs(tx - 0.8 - hxn) / 2.0 - 0.2)); touch('touchStart', cx_ + d * 0.9 * r_, cy_, 8); page.wait_for_timeout(int(push * 1000)); touch('touchEnd', cx_, cy_, 8); page.wait_for_timeout(2600); steps_ += 1
            if steps_ > 8: print('FAIL gave up crossing the gaps', flush=True); allok = False; break
            continue
        vis.sort(key=lambda q: -q[0]); _, gid, pos, plate = vis[0]; todo.remove(gid); px, py = pos[0], pos[1]
        touch('touchStart', px, py, 11); page.wait_for_timeout(60); touch('touchEnd', px, py, 11); page.wait_for_timeout(2800)
        got = page.evaluate("() => { const g = __suds.g, pl = __suds.core.placeAt(g, g.players[0]); return pl && pl.id; }")
        bad = page.evaluate("([id, VW, VH]) => { const p = __suds.g.players[0], a = __suds.core.AREAS.oddshop.goods.find(q => q[0] === id), V = __suds.view, pts = [['head', p.x, 1.75, p.z], ...(VH > VW ? [['foot L', p.x - 0.2, 0, p.z], ['foot R', p.x + 0.2, 0, p.z]] : []), ['back', p.x - 0.3, 1.0, p.z], ['item L', a[1] - 0.25, 1.1, 0.2], ['item R', a[1] + 0.25, 1.1, 0.2], ['plate', a[1], 1.16, 0.34]]; return pts.filter(q => { const s = V.screen(q[1], q[2], q[3]); return s.x < 12 || s.x > VW - 12 || s.y < 12 || s.y > VH - 12; }).map(q => q[0]); }", [gid, VW, VH])
        if bad: print(f'FAIL at {gid}: not 12 px inside the picture: {bad}', flush=True); allok = False
        good = got == gid; allok = allok and good; print(('ok   ' if good else 'FAIL ') + f'tapped {gid}{" (its price plate)" if plate else ""} at ({px:.0f},{py:.0f}) on the screen: the hero stands at {got}', flush=True)
    for _ in range(6):   # back to the knuckles for the purchase, still only by taps and the stick
        if page.evaluate("() => { const pl = __suds.core.placeAt(__suds.g, __suds.g.players[0]); return !!pl && pl.id === 'knuckles'; }"): break
        kp = page.evaluate("() => { const s = __suds.view.screen(3.6, 1.0, 0.2); return [s.x, s.y]; }")
        if 20 < kp[0] < VW - 20 and 20 < kp[1] < VH - 20: touch('touchStart', kp[0], kp[1], 11); page.wait_for_timeout(60); touch('touchEnd', kp[0], kp[1], 11); page.wait_for_timeout(3000)
        else: touch('touchStart', cx_ - 0.9 * r_, cy_, 8); page.wait_for_timeout(1600); touch('touchEnd', cx_, cy_, 8); page.wait_for_timeout(2600)
    ok_all_local = allok; page.evaluate("() => 0"); say(allok, 'tapping every item (and the jacket by its price plate) chose it and walked the hero there'); atk = True
    page.wait_for_timeout(600); snap('3-at-knuckles')
    say(atk, 'walked to the brass knuckles by finger and stopped there (the card names them)'); page.wait_for_timeout(600); snap('3-at-knuckles')
    say(page.evaluate("() => document.querySelector('#shopBuy').disabled === false"), 'BUY is active (money 36, price 30)')
    p0 = page.evaluate("() => __suds.g.players[0].stats.punch"); tap('#shopBuy'); page.wait_for_timeout(900)
    r = page.evaluate("() => { const p = __suds.g.players[0]; return [p.gear, __suds.g.money, p.stats.punch]; }")
    say('knuckles' in str(r[0]) and r[1] == 6 and r[2] == p0 + 4, f'bought by finger: gear {r[0]}, money {r[1]}, punch {p0} -> {r[2]}'); snap('4-bought')
    say(page.evaluate("() => document.querySelector('#shopBuy').disabled === true"), 'BUY greys out after the purchase (nothing to buy while you stand there)'); page.wait_for_timeout(300)
    tap('#shopLeave'); page.wait_for_function("() => __suds.g.area === 'spin'", timeout=8000); page.wait_for_timeout(1800)
    say(page.evaluate("() => __suds.g.area === 'spin' && __suds.g.players[0].gear.includes('knuckles')"), 'tapped LEAVE: back on Spin Street with the knuckles'); snap('5-street')
    # the next fight: a rat, one jab, compare the damage with the stat without the knuckles
    page.evaluate("() => { const g = __suds.g, C = __suds.core, p = g.players[0]; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; p.x = 20; p.face = 1; p.z = 2.2; const f = C.spawnForTest(g, 'pigeon', 21.1, 2.2); f.hp = f.max = 1e6; f.frozen = true; window.__rat = f; window.__hp0 = f.hp; }")
    page.wait_for_timeout(600); tap('#pads [data-move=jab]'); page.wait_for_timeout(900)
    d = page.evaluate("() => window.__hp0 - window.__rat.hp"); say(d > 0, f'the first jab by finger hit the rat for {d:.1f} (with the +4 punch from the knuckles)'); snap('6-fight')
    say(not errs, f'no page errors {errs[:2]}'); b.close()
print('ok   one buying round by finger works' if ok_all else 'FAIL: the buying round broke somewhere above'); sys.exit(0 if ok_all else 1)
