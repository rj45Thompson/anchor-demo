"""Plays Saltwater Slam in headless system Chrome: PC with keys and mouse, phone landscape and upright with touch.
py -3 volley/tests/play.py [out_dir] [base_url]
Each run opens the menu, starts a match, serves, and chases the ball with real input until it has touched it and a point is scored.
Exit code 0 means every run did. Frames go to out_dir (default: the system temp folder, slam-frames)."""
import functools, http.server, os, socket, sys, tempfile, threading, time
from playwright.sync_api import sync_playwright

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), 'slam-frames')
os.makedirs(OUT, exist_ok=True)
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
if len(sys.argv) > 2:
    BASE = sys.argv[2]
else:
    s = socket.socket(); s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]; s.close()
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    Quiet.extensions_map = {**Quiet.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    BASE = f'http://127.0.0.1:{port}/'
URL = BASE + 'volley/'
bad = []
def check(ok, what):
    print(('  ok   ' if ok else '  FAIL ') + what, flush=True)
    if not ok: bad.append(what)

STATE = """() => { const s = window.__slam, m = s.m; if (!m) return {screen: s.screen};
  const b = m.ball, p = m.players[0]; const G = 17;
  const at = (h) => { const d = b.vy*b.vy + 2*G*(b.y-h); if (d < 0) return null; const t = (b.vy+Math.sqrt(d))/G; return {t, x: b.x+b.vx*t, z: b.z+b.vz*t}; };
  window.__ev = window.__ev || {};
  return {screen: s.screen, phase: m.phase, server: m.server, score: m.score, touches: m.touches, poss: m.poss, last: m.last,
    b: {x: b.x, y: b.y, z: b.z, vy: b.vy, tossed: b.tossed}, p: {x: p.x, y: p.y, z: p.z, state: p.state}, low: at(1.6), high: at(3.9)}; }"""

def play(name, vp, touch):
    print(f'--- {name}', flush=True)
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True,
                                args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
        ctx = br.new_context(viewport=vp, has_touch=touch, is_mobile=touch)
        page = ctx.new_page()
        errors = []
        outside = set()
        pending = set()
        page.on('request', lambda r: pending.add(r.url))
        page.on('requestfinished', lambda r: pending.discard(r.url))
        page.on('requestfailed', lambda r: pending.discard(r.url))
        page.on('request', lambda r: outside.add(r.url) if r.url.startswith('http') and not r.url.startswith(BASE) else None)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.add_init_script('window.__slamTest = true')
        page.goto(URL)
        try:
            page.wait_for_function("window.__slam && window.__slam.screen === 'title'", timeout=40000)
        except Exception:
            print('  never reached the title. boot text:', page.evaluate("(document.getElementById('boot') || {}).textContent"), '| errors:', errors[:3], '| still loading:', sorted(pending)[:8], flush=True)
            raise
        time.sleep(0.6)
        page.screenshot(path=f'{OUT}/{name}-1-title.png')
        def press_button(label):
            b = next(x for x in page.evaluate('window.__slam.buttons()') if x['label'] == label)
            x, y = b['x'] + b['w'] / 2, b['y'] + b['h'] / 2
            if touch: page.touchscreen.tap(x, y)
            else: page.mouse.click(x, y)
            time.sleep(0.35)
        press_button('HOW TO PLAY')
        page.screenshot(path=f'{OUT}/{name}-2-how.png')
        press_button('GOT IT')
        press_button('PLAY')
        page.screenshot(path=f'{OUT}/{name}-3-modes.png')
        press_button('TOURNAMENT')
        page.screenshot(path=f'{OUT}/{name}-3-team.png')
        if touch:
            press_button('DUNE DOGS')
            check(page.evaluate('window.__slam.screen') == 'team', f'{name}: the first tap on a team only shows its stats')
        press_button('DUNE DOGS')
        page.screenshot(path=f'{OUT}/{name}-3-ladder.png')
        press_button('PLAY ROUND 1')
        check(page.evaluate('window.__slam.screen') == 'play', f'{name}: the menu starts a match')
        cdp = ctx.new_cdp_session(page) if touch else None
        P = page.evaluate('window.__slam.pad()')
        held = set(); stick = {'on': False}
        def move(mx, mz):
            if touch:
                ox, oy = P['stick']['x'], P['stick']['y']; R = P['stick']['r'] * 0.55
                if abs(mx) + abs(mz) < 0.05:
                    if stick['on']:
                        cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); stick['on'] = False
                    return
                if not stick['on']:
                    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': ox, 'y': oy, 'id': 1}]}); stick['on'] = True
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': ox + mx * R, 'y': oy + mz * R, 'id': 1}]})
            else:
                want = set()
                if mx > 0.3: want.add('d')
                if mx < -0.3: want.add('a')
                if mz > 0.3: want.add('s')
                if mz < -0.3: want.add('w')
                for k in held - want: page.keyboard.up(k)
                for k in want - held: page.keyboard.down(k)
                held.clear(); held.update(want)
        def tap(which):
            if touch:
                move(0, 0)
                q = P[which]
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': q['x'], 'y': q['y'], 'id': 2}]})
                time.sleep(0.04)
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
            else:
                page.keyboard.press('j' if which == 'hit' else 'k')
        t0 = time.time(); touched = False; scored = False; tossed = False; last_tap = 0; shot = 0; mine = set(); jumped = False
        while time.time() - t0 < 75:
            s = page.evaluate(STATE)
            if s['screen'] != 'play': break
            if s['last'] == 0 and s['phase'] != 'serve': touched = True
            if sum(s['score']) > 0: scored = True
            if touched and scored and time.time() - t0 > 18: break
            now = time.time()
            if shot < 4 and now - t0 > 3 + shot * 4.5:
                page.screenshot(path=f'{OUT}/{name}-5-rally{shot}.png'); shot += 1
            if s['phase'] == 'serve':
                move(0, 0)
                if s['server'] == 0:
                    if not s['b']['tossed'] and now - last_tap > 1.2:
                        if not tossed: page.screenshot(path=f'{OUT}/{name}-4-serve.png'); tossed = True
                        tap('hit'); last_tap = now
                    elif s['b']['tossed'] and s['b']['vy'] < 0 and s['b']['y'] < 3.0 and now - last_tap > 0.25:
                        tap('hit'); last_tap = now
            elif s['phase'] == 'rally':
                tgt = s['low']
                if tgt and tgt['x'] < 0.3 and not (s['poss'] == 0 and s['last'] == 0):
                    dx, dz = tgt['x'] - s['p']['x'], tgt['z'] - s['p']['z']
                    d = (dx * dx + dz * dz) ** 0.5
                    if d > 0.5: move(dx / d, dz / d)
                    else:
                        move(0, 0)
                        if s['b']['y'] < 3.0 and s['b']['vy'] < 0 and now - last_tap > 0.3: tap('hit'); last_tap = now
                else: move(0, 0)
            else: move(0, 0)
            time.sleep(0.03)
        move(0, 0)
        check(touched, f'{name}: the player touched the ball with {"touch" if touch else "keys"}')
        check(scored, f'{name}: a point was scored')
        if page.evaluate('window.__slam.screen') == 'play':
            if touch: page.touchscreen.tap(P['pause']['x'], P['pause']['y'])
            else: page.keyboard.press('Escape')
            time.sleep(0.4)
            check(page.evaluate('window.__slam.screen') == 'pause', f'{name}: the match pauses')
            page.screenshot(path=f'{OUT}/{name}-6-pause.png')
            press_button('QUIT')
            check(page.evaluate('window.__slam.screen') == 'title', f'{name}: QUIT leads back to the title')
            if not touch:   # two people on one keyboard
                press_button('PLAY'); press_button('2 PLAYERS: VERSUS'); press_button('NORMAL')
                x0 = page.evaluate('[window.__slam.m.players[0].x, window.__slam.m.players[2].x, window.__slam.m.players[2].z]')
                page.keyboard.down('ArrowUp'); time.sleep(0.8); page.keyboard.up('ArrowUp')
                x1 = page.evaluate('[window.__slam.m.players[0].x, window.__slam.m.players[2].x, window.__slam.m.players[2].z]')
                check(x1[2] < x0[2] - 0.5, f'{name}: in versus the arrow keys move player 2')
                z0 = page.evaluate('window.__slam.m.players[0].z')
                page.keyboard.down('s'); time.sleep(0.8); page.keyboard.up('s')
                check(abs(page.evaluate('window.__slam.m.players[0].z') - z0) > 0.3, f'{name}: and WASD moves player 1')
        check(not errors, f'{name}: no page errors {errors[:3]}')
        check(not outside, f'{name}: everything loads from the same site {sorted(outside)[:3]}')
        br.close()

def dropped_requests():
    name = 'dropped requests'
    print(f'--- {name}', flush=True)
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True,
                                args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
        page = br.new_page(viewport={'width': 640, 'height': 360})
        dropped = []
        def once(route):
            url = route.request.url
            if url in dropped: route.continue_()
            else: dropped.append(url); route.abort()
        page.route('**/ui/hit-down.png', once)
        page.route('**/models/girl.glb', once)
        page.goto(URL)
        try:
            page.wait_for_function("window.__slam && window.__slam.screen === 'title'", timeout=40000)
            ok = True
        except Exception:
            ok = False
        check(len(dropped) == 2, f'{name}: an image and a model were each dropped once')
        check(ok, f'{name}: the game still reaches its title')
        br.close()

def cup_is_safe():
    name = 'cup progress'
    print(f'--- {name}', flush=True)
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True,
                                args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
        page = br.new_page(viewport={'width': 640, 'height': 360})
        page.add_init_script("""localStorage.setItem('slam.cup', JSON.stringify({team: 1, round: 3}))""")
        page.goto(URL)
        page.wait_for_function("window.__slam && window.__slam.screen === 'title'", timeout=40000)
        def press_button(label):
            b = next(x for x in page.evaluate('window.__slam.buttons()') if x['label'] == label)
            page.mouse.click(b['x'] + b['w'] / 2, b['y'] + b['h'] / 2)
            time.sleep(0.35)
        saved = "localStorage.getItem('slam.cup')"
        press_button('PLAY'); press_button('TOURNAMENT'); press_button('NEW TEAM')
        check(page.evaluate('window.__slam.screen') == 'abandon', f'{name}: NEW TEAM on a half-won cup asks first')
        check(page.evaluate(saved) is not None and '"round":3' in page.evaluate(saved), f'{name}: nothing is deleted by asking')
        press_button('KEEP MY CUP')
        check(page.evaluate('window.__slam.screen') == 'ladder', f'{name}: KEEP MY CUP goes back to the ladder')
        press_button('NEW TEAM'); press_button('THROW IT AWAY')
        check(page.evaluate('window.__slam.screen') == 'team' and page.evaluate(saved) is None, f'{name}: THROW IT AWAY starts over')
        br.close()

def sounds_load():
    name = 'sounds'
    print(f'--- {name}', flush=True)
    here = os.path.dirname(os.path.abspath(__file__))
    homemade = [f for f in os.listdir(os.path.dirname(here)) if f.endswith('.js') and any(w in open(os.path.join(os.path.dirname(here), f), encoding='utf8').read() for w in ('createOscillator', 'createBiquadFilter'))]
    check(not homemade, f'{name}: nothing in the game synthesises sound {homemade}')
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--autoplay-policy=no-user-gesture-required'])
        page = br.new_page()
        page.goto(URL + 'share.jpg')
        got = page.evaluate("""async (u) => { const a = await import(u + 'audio.js'); a.wake();
          const wait = (ms) => new Promise(r => setTimeout(r, ms));
          for (let i = 0; i < 150 && !(a.probe().loaded > 0 && a.probe().loaded >= a.probe().total); i++) await wait(100);
          const names = ['bump','set','free','shank','dig','spike','super','block','crush','dive','jump','toss','land','net','perfect','point','roar','ohh','over','ui'];
          const silent = [];
          for (const n of names) { const before = (a.probe().fired || {})[n] || 0; a.play(n); await wait(30); if (((a.probe().fired || {})[n] || 0) <= before) silent.push(n); }
          return {probe: a.probe(), silent}; }""", URL)
        p = got['probe']
        check(not p.get('failed'), f"{name}: every recording downloads and decodes {p.get('failed')}")
        check(not got['silent'], f"{name}: every moment in the game has a sound that plays {got['silent']}")
        br.close()

def play_test_fixes():
    """From the 12-17 play-test: kid always in frame, ball in the server's hands, stick out of the way, POINT! clear of pause."""
    for name, vp in (('landscape', {'width': 915, 'height': 412}), ('upright', {'width': 412, 'height': 915})):
        print(f'--- play-test fixes, {name}', flush=True)
        with sync_playwright() as pw:
            br = pw.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True,
                                    args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
            page = br.new_context(viewport=vp, has_touch=True, is_mobile=True).new_page()
            page.add_init_script('window.__slamTest = true')
            page.goto(URL)
            page.wait_for_function("window.__slam && window.__slam.screen === 'title'", timeout=40000)
            def tap(label):
                b = next(x for x in page.evaluate('window.__slam.buttons()') if x['label'] == label)
                page.touchscreen.tap(b['x'] + b['w'] / 2, b['y'] + b['h'] / 2)
                time.sleep(0.5)
            tap('PLAY'); tap('QUICK MATCH'); tap('EASY')
            time.sleep(3.2)
            held = page.evaluate('window.__slam.look().held')
            check(held and held['fromHands'] < 0.45 and held['height'] < 1.45, f"{name}: the ball waits in the server's hands, below the face {held}")
            bad_at = []
            spots = [('back left', -9.5, 4.0, 7, False), ('back far', -10.5, -4.0, 8.5, False), ('at the net', -0.8, 0, -9, False), ('they serve', -6, 3.5, 9.7, True)]
            for label, x, z, bx, serve in spots:
                for i in range(14):
                    page.evaluate("""(a) => { const m = window.__slam.m, p = m.players[0];
                      Object.assign(p, {x: a[0], z: a[1], y: 0, vx: 0, vz: 0, vy: 0, state: 'idle'});
                      m.phase = 'point'; m.phaseT = 0; m.winner = -1;
                      Object.assign(m.ball, {held: false, tossed: false, x: a[2], y: 3, z: 0, vx: 0, vy: 0.3, vz: 0}); }""", [x, z, bx])
                    time.sleep(0.12)
                    if i < 2: continue
                    l = page.evaluate('window.__slam.look()')
                    ok = all(0 <= px <= l['W'] and 0 <= py <= l['H'] for px, py in (l['feet'], l['head']))
                    if not ok: bad_at.append((label, [round(v) for v in l['feet']], [round(v) for v in l['head']]))
                if label == 'back left':
                    a = page.evaluate('window.__slam.look()')   # since the 12-31 camera the kid mostly stands clear of the stick; where it does not, the stick fades
                    check(a['stickAlpha'] <= 0.1 or not a['underStick'], f"{name}: with your kid at the back left, no solid joystick lies on it ({a['stickAlpha']}, under it: {a['underStick']})")
            check(not bad_at, f'{name}: your kid is on screen wherever the ball goes {bad_at[:3]}')
            page.evaluate("""() => { const m = window.__slam.m; m.events.push({type: 'point', team: 1, why: 'in', rally: 3}); }""")
            hits, seen = [], 0
            for i in range(30):
                l = page.evaluate('window.__slam.look()')
                c, q = l['call'], l['pause']
                if c:
                    seen += 1
                    if c['x'] < q['x'] + q['r'] and c['x'] + c['w'] > q['x'] - q['r'] and c['y'] < q['y'] + q['r'] and c['y'] + c['h'] > q['y'] - q['r']:
                        hits.append(c)
                page.evaluate('() => { window.__slam.m.phaseT = 0; }')
                time.sleep(0.07)
            check(seen > 5 and not hits, f'{name}: the POINT! sign never crosses the pause button (seen {seen}, overlaps {hits[:2]})')
            br.close()

def whole_match():
    """A full match to the end, the computer playing all four at high speed: the score is a legal result, the result screen comes up, REMATCH starts again."""
    name = 'whole match'
    print(f'--- {name}', flush=True)
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True,
                                args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
        page = br.new_page(viewport={'width': 640, 'height': 360})
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.add_init_script('window.__slamTest = true')
        page.goto(URL)
        page.wait_for_function("window.__slam && window.__slam.screen === 'title'", timeout=40000)
        def press_button(label):
            b = next(x for x in page.evaluate('window.__slam.buttons()') if x['label'] == label)
            page.mouse.click(b['x'] + b['w'] / 2, b['y'] + b['h'] / 2)
            time.sleep(0.35)
        press_button('PLAY'); press_button('QUICK MATCH'); press_button('NORMAL')
        page.evaluate('window.__slam.m.players[0].human = null; window.__slamSpeed = 40')
        try:
            page.wait_for_function("window.__slam.screen === 'over'", timeout=150000)
            ended = True
        except Exception:
            ended = False
        st = page.evaluate('({score: window.__slam.m.score, winner: window.__slam.m.winner, phase: window.__slam.m.phase})')
        check(ended, f'{name}: a match to 15 ends on the result screen {st}')
        if ended:
            hi, lo = max(st['score']), min(st['score'])
            check((hi >= 15 and hi - lo >= 2) or hi == 19, f"{name}: {st['score']} is a legal final score")
            check(st['score'][st['winner']] == hi, f'{name}: the winner is the side with more points')
            fx = page.evaluate('window.__slam.fx()')
            check(fx['loaded'] and fx['fired'].get('dust') and fx['fired'].get('sparks'), f'{name}: the baked effects loaded and played on hits and landings {fx}')
            time.sleep(1.5)
            page.screenshot(path=f'{OUT}/whole-match-over.png')
            page.evaluate('window.__slamSpeed = 1')
            press_button('REMATCH')
            check(page.evaluate("window.__slam.screen === 'play' && window.__slam.m.score.join() === '0,0'"), f'{name}: REMATCH starts a new match at 0-0')
        check(not errors, f'{name}: no page errors {errors[:3]}')
        br.close()

play('pc', {'width': 1280, 'height': 720}, False)
play('phone', {'width': 915, 'height': 412}, True)
play('upright', {'width': 412, 'height': 915}, True)
dropped_requests()
cup_is_safe()
sounds_load()
play_test_fixes()
whole_match()
print('frames in', OUT)
print('all ok' if not bad else f'{len(bad)} FAILED')
sys.exit(1 if bad else 0)
