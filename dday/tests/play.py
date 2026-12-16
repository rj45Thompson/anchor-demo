# Plays D-Day in headless system Chrome (WebGPU) and saves frames to look at.  py -3 dday/tests/play.py <frames-folder>
import functools, http.server, pathlib, sys, tempfile, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp(prefix='dday-frames-'))
OUT.mkdir(parents=True, exist_ok=True)


class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}

    def log_message(self, *a):
        pass


server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{server.server_address[1]}/dday/'
bad = []


def check(ok, what):
    print('ok  ' if ok else 'FAIL', what, flush=True)
    if not ok:
        bad.append(what)


with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True,
                          args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    page = b.new_page(viewport={'width': 1280, 'height': 720})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.goto(URL)
    try:
        page.wait_for_function('window.__dday', timeout=60000)
    except Exception:
        page.screenshot(path=str(OUT / 'boot-failed.png'))
        print('\n'.join(errors))
        raise
    page.wait_for_timeout(2500)
    page.screenshot(path=str(OUT / '01-title.png'))
    check(page.locator('#go').is_visible(), 'the title offers MAN THE GUNS')
    check(page.evaluate('__dday.camera.view?.enabled && __dday.camera.view.offsetX < -200'), 'the title holds our ship right of the menu')
    page.click('#volume')
    check(page.inner_text('#volume').lower() == 'volume: loud', 'the volume plate steps normal to loud')
    page.reload()
    page.wait_for_function('window.__dday', timeout=60000)
    page.wait_for_timeout(800)
    check(page.evaluate('__dday.sound.volume') == 'loud', 'the volume is remembered')
    page.click('#volume')
    page.click('#volume')
    check(page.evaluate('__dday.sound.volume') == 'normal', 'and it comes round to normal again')
    page.click('#go')
    page.wait_for_timeout(1500)
    check(page.evaluate('__dday.S.mode') == 'play', 'the run starts')
    check(page.locator('#goal').is_visible(), 'the run opens by saying how to win')
    check(page.evaluate('__dday.sound.running'), 'sound is running once the player has clicked')
    check(page.evaluate('__dday.sound.level()') > 0.005, 'the engines can be heard')
    page.keyboard.press('KeyM')
    page.wait_for_timeout(700)
    check(page.evaluate('__dday.sound.muted && __dday.sound.level() < 0.002'), 'M silences the game')
    page.keyboard.press('KeyM')
    page.wait_for_timeout(500)
    check(page.evaluate('!__dday.sound.muted'), 'M brings the sound back')

    # close looks at each modelled aircraft, to read which way its nose points
    page.evaluate('__dday.S.mode = "look"')
    for kind in ['b17', 'p47', 'bf109', 'fw190']:
        page.evaluate('k => __dday.inspect(k)', kind)
        page.wait_for_timeout(500)
        page.screenshot(path=str(OUT / f'00-model-{kind}.png'))
    page.evaluate('__dday.inspect(null); __dday.S.mode = "play"')
    page.wait_for_timeout(500)

    # a real mouse, under pointer lock. The pointer is put down first: its jump from the title's button is not the drag.
    page.mouse.move(640, 300)
    page.wait_for_timeout(300)
    check(page.evaluate('!!document.pointerLockElement'), 'the run takes the mouse (pointer lock)')
    page.evaluate('__dday.aimAt(1.6, -0.4)')
    a0 = page.evaluate('({...__dday.S.want.ball})')
    m0 = page.evaluate('__dday.S.guns.ball.ammo')
    page.mouse.down()
    for i in range(1, 16):
        page.mouse.move(640 + i * 14, 300 + i * 5)
        page.wait_for_timeout(50)
    a1 = page.evaluate('({...__dday.S.want.ball})')
    m1 = page.evaluate('__dday.S.guns.ball.ammo')
    page.mouse.up()
    check(a1['az'] > a0['az'] + 0.1 and a1['el'] < a0['el'] - 0.03, 'moving the mouse right and down swings the guns right and down')
    check(m1 < m0, 'the left mouse button fires')
    page.wait_for_timeout(3500)

    views = {'ball': [(1.65, -0.2), (0.35, -0.75)], 'top': [(-0.95, 0.28), (2.75, 0.45)], 'tail': [(3.14, 0.1)]}
    for i, (st, aims) in enumerate(views.items()):
        page.keyboard.press(f'Digit{i + 1}')
        page.wait_for_timeout(1300)
        check(page.evaluate('__dday.S.station') == st, f'key {i + 1} mans the {st} guns')
        for j, (az, el) in enumerate(aims):
            page.evaluate('a => __dday.aimAt(a[0], a[1])', [az, el])
            page.wait_for_timeout(700)
            page.screenshot(path=str(OUT / f'02-{st}-{j}.png'))
        before = page.evaluate('__dday.S.guns[__dday.S.station].ammo')
        page.keyboard.down('Space')
        page.wait_for_timeout(900)
        flying = page.evaluate('__dday.rounds.live.length')
        page.screenshot(path=str(OUT / f'03-{st}-firing.png'))
        page.keyboard.up('Space')
        after = page.evaluate('__dday.S.guns[__dday.S.station].ammo')
        check(after < before and flying > 0, f'{st}: holding Space fires ({before} -> {after}, {flying} rounds in the air)')
        page.wait_for_timeout(500)
        a0 = page.evaluate('({...__dday.S.aim[__dday.S.station]})')
        page.keyboard.down('KeyA')
        page.wait_for_timeout(450)
        page.keyboard.up('KeyA')
        page.wait_for_timeout(350)
        a1 = page.evaluate('({...__dday.S.aim[__dday.S.station]})')
        check(abs(a1['az'] - a0['az']) > 0.05, f'{st}: the mount swivels')

    page.keyboard.press('Digit2')
    page.wait_for_timeout(1300)
    page.evaluate('__dday.aimAt(Math.PI, 0.075)')
    page.wait_for_timeout(300)
    n0 = page.evaluate('__dday.S.guns.top.ammo')
    page.keyboard.down('Space')
    page.wait_for_timeout(900)
    masked = page.evaluate('__dday.S.masked')
    page.screenshot(path=str(OUT / '03-cut-out.png'))
    page.keyboard.up('Space')
    check(masked and page.evaluate('__dday.S.guns.top.ammo') == n0, 'the top guns will not fire through our own fin')
    page.evaluate('__dday.aimAt(Math.PI, 0.95)')
    page.wait_for_timeout(300)
    page.keyboard.down('Space')
    page.wait_for_timeout(600)
    page.keyboard.up('Space')
    check(page.evaluate('__dday.S.guns.top.ammo') < n0, 'they fire again once the fin is out of the way')
    page.keyboard.press('Digit3')
    page.wait_for_timeout(1300)
    page.keyboard.down('Space')
    page.wait_for_function('__dday.S.guns[__dday.S.station].locked', timeout=15000)
    hot = page.evaluate('__dday.S.guns[__dday.S.station].locked')
    page.screenshot(path=str(OUT / '04-overheated.png'))
    page.keyboard.up('Space')
    check(hot, 'a long burst overheats the barrels')

    # a fighter wave: put the sight on the nearest bandit and hold the trigger until one falls
    page.evaluate('__dday.battle.wave = 0; __dday.battle.enemies.length = 0; __dday.battle.damage = 0; __dday.battle.t = 4.9')
    page.wait_for_function('__dday.battle.enemies.length > 0', timeout=10000)
    page.wait_for_timeout(500)
    page.screenshot(path=str(OUT / '07-wave-called.png'))
    page.keyboard.press('Digit2')
    page.wait_for_timeout(1300)
    page.evaluate('''() => {
      window.__track = setInterval(() => {
        const d = __dday, e = d.battle.enemies.filter(e => e.state !== 'down').sort((a, b) => Math.hypot(...a.p) - Math.hypot(...b.p))[0];
        const g = d.S.guns.top; g.heat = 0; g.locked = false; g.ammo = 1000;
        if (!e) { d.fire(false); return; }
        const t = Math.hypot(...e.p) / 880, q = e.p.map((c, i) => c + e.v[i] * t - [0, 2.25, -4.6][i]);
        d.aimAt(Math.atan2(q[0], -q[2]), Math.atan2(q[1], Math.hypot(q[0], q[2])));
        d.fire(Math.hypot(...e.p) < 1100);
      }, 30);
    }''')
    try:
        page.wait_for_function('+document.querySelector("#hurt").style.opacity > 0.2', timeout=40000)
    except Exception:
        print('no hit wash. state:', page.evaluate('({mode: __dday.S.mode, t: __dday.battle.t, phase: __dday.battle.phase, wave: __dday.battle.wave, damage: __dday.battle.damage, fps: __dday.S.fps, hidden: document.hidden, lock: !!document.pointerLockElement, enemies: __dday.battle.enemies.map(e => [e.state, e.firing, Math.round(Math.hypot(...e.p))])})'))
        raise
    check(True, 'hits on our ship wash the edge of the screen they come from')
    page.screenshot(path=str(OUT / '07-hurt.png'))
    page.wait_for_function('__dday.battle.hits > 0', timeout=40000)
    page.screenshot(path=str(OUT / '08-hitting.png'))
    check(page.locator('#guncam').is_visible(), 'the gun camera opens on the fighter being hit')
    page.wait_for_function('__dday.battle.kills > 0', timeout=60000)
    page.wait_for_timeout(900)
    page.screenshot(path=str(OUT / '09-kill.png'))
    check(page.evaluate('__dday.battle.kills') > 0, 'the guns bring down a fighter')
    page.evaluate('clearInterval(__track); __dday.fire(false); __dday.aimAt(2.9, 0.2)')
    page.wait_for_timeout(700)
    page.screenshot(path=str(OUT / '10-arrow.png'))

    # flak over the coast
    page.evaluate('__dday.battle.wave = 99; __dday.battle.enemies.length = 0; __dday.battle.t = 318; __dday.battle.damage = 10; __dday.aimAt(2.4, 0.3)')
    page.wait_for_timeout(5000)
    page.screenshot(path=str(OUT / '11-flak.png'))

    page.evaluate('__dday.battle.wave = 1; __dday.battle.enemies.length = 0; __dday.battle.t = 25')
    page.wait_for_timeout(600)
    page.screenshot(path=str(OUT / '10b-skip.png'))
    check(page.locator('#skip').is_visible(), 'a clear sky offers NEXT CONTACT')
    page.keyboard.press('KeyN')
    page.wait_for_timeout(500)
    check(page.evaluate('__dday.battle.t > 50 && __dday.battle.t < 56'), 'N skips to just before the next wave')

    # a hurt ship: an engine alight, seen from the ball turret
    page.keyboard.press('Digit1')
    page.wait_for_timeout(1300)
    page.evaluate('__dday.battle.t = 190; __dday.battle.damage = 78; __dday.aimAt(2.15, 0.06)')
    page.wait_for_timeout(2500)
    page.screenshot(path=str(OUT / '11b-engine-fire.png'))

    page.keyboard.press('KeyP')
    page.wait_for_timeout(500)
    check(page.evaluate('__dday.S.mode') == 'pause', 'P pauses')
    page.screenshot(path=str(OUT / '05-pause.png'))
    page.click('#resume')
    page.wait_for_timeout(500)
    check(page.evaluate('__dday.S.mode') == 'play', 'resume goes back to the guns')
    page.keyboard.press('KeyP')
    page.wait_for_timeout(300)
    page.click('#quit')
    page.wait_for_timeout(500)
    check(page.evaluate('__dday.S.mode') == 'title', 'end the run goes back to the title')

    # the two endings, each to its results screen
    page.click('#go')
    page.wait_for_timeout(800)
    page.evaluate('__dday.battle.wave = 99; __dday.battle.t = 359.5')
    page.wait_for_function('__dday.battle.phase === "drop"', timeout=15000)
    for at, name in [(2.3, '12-bombs-away'), (4.6, '12b-stick'), (9.4, '12c-impacts')]:
        page.wait_for_function('t => __dday.battle.phaseT >= t', arg=at, timeout=30000)
        page.screenshot(path=str(OUT / f'{name}.png'))
    page.wait_for_function('__dday.S.mode === "results"', timeout=40000)
    page.wait_for_timeout(500)
    page.screenshot(path=str(OUT / '13-victory.png'))
    check(page.inner_text('#resTitle').upper() == 'BOMBS ON TARGET', 'surviving to the drop is victory, with a results screen')
    page.click('#again')
    page.wait_for_timeout(800)
    check(page.evaluate('__dday.S.mode === "play" && __dday.battle.phase === "run" && __dday.battle.t < 10'), 'fly it again starts a fresh run')
    page.evaluate('__dday.battle.damage = 101')
    page.wait_for_timeout(2600)
    page.screenshot(path=str(OUT / '14-going-down.png'))
    page.wait_for_function('__dday.S.mode === "results"', timeout=30000)
    page.wait_for_timeout(500)
    page.screenshot(path=str(OUT / '15-defeat.png'))
    check(page.inner_text('#resTitle').upper() == 'SHIP LOST', 'a ship with no airframe left is a defeat')
    page.click('#resQuit')
    page.wait_for_timeout(500)
    check(page.evaluate('__dday.S.mode') == 'title', 'stand down goes back to the title')
    st = page.evaluate('__dday.sound.stats')
    check(all(st[k] > 0 for k in ['gun', 'flak', 'boom', 'radio', 'hit', 'bars', 'clips']), f'guns, flak, explosions, hits, the interphone and the music all sounded {st}')
    print('fps', round(page.evaluate('__dday.S.fps'), 1))
    check(not errors, 'no errors on the page: ' + ' | '.join(errors[:5]))
    page.close()

    # two gunners: a stand-in for the phone relay, with two pads this script presses
    cp = b.new_page(viewport={'width': 1280, 'height': 720})
    cerr = []
    cp.on('pageerror', lambda e: cerr.append(str(e)))
    cp.add_init_script('''window.__ddayPhonePad = { start: async (o) => {
      window.__buzz = [];
      let n = 0;
      const pad = () => ({connected: false, vibrationActuator: {seat: n++, playEffect(t, q) { window.__buzz.push([this.seat, q.duration]); }}, axes: [0, 0, 0, 0], buttons: Array.from({length: 17}, () => ({pressed: false}))});
      const p = {code: 'TEST', pads: new Map([[0, pad()], [1, pad()]]), drawQR(c) { c.width = c.height = 32; }, close() {}};
      window.__join = (i) => { p.pads.get(i).connected = true; o.onJoin(); };
      window.__pads = p.pads; return p; } };''')
    cp.goto(URL)
    cp.wait_for_function('window.__dday', timeout=60000)
    cp.click('#two')
    cp.wait_for_function('window.__pads')
    cp.wait_for_timeout(500)
    cp.screenshot(path=str(OUT / '17-room-empty.png'))
    check(cp.locator('#coopGo').is_disabled(), 'two gunners: no start until a phone has joined')
    check(cp.evaluate('__dday.camera.position.length() > 25 && __dday.camera.children.every(c => !c.visible)'), 'two gunners: the room is over the flyaround, with no guns in the picture')
    cp.evaluate('__join(0); __join(1)')
    cp.wait_for_timeout(300)
    check(not cp.locator('#coopGo').is_disabled(), 'two gunners: a joined phone enables the start')
    cp.click('#coopGo')
    cp.wait_for_timeout(2500)
    check(cp.evaluate('__dday.coop.on && __dday.S.mode === "play"'), 'two gunners: the run starts split')
    before = cp.evaluate('__dday.coop.gunners.map(g => [g.want.az, g.gun.ammo])')
    cp.evaluate('__pads.get(0).axes[0] = 0.8; __pads.get(1).buttons[0].pressed = true')
    cp.wait_for_timeout(900)
    cp.screenshot(path=str(OUT / '17-two-gunners.png'))
    after = cp.evaluate('__dday.coop.gunners.map(g => [g.want.az, g.gun.ammo])')
    check(abs(after[0][0] - before[0][0]) > 0.2 and abs(after[1][0] - before[1][0]) < 0.01, 'two gunners: phone 1 swings the top turret and only that')
    check(after[1][1] < before[1][1] and after[0][1] == before[0][1], 'two gunners: phone 2 fires the tail guns and only those')
    cp.evaluate('__pads.get(0).axes[0] = 0; __pads.get(1).buttons[0].pressed = false; __pads.get(1).buttons[3].pressed = true')
    cp.wait_for_timeout(500)
    check(cp.evaluate('__dday.coop.gunners.map(g => g.id).join()') == 'top,ball', 'two gunners: phone 2 drops into the ball turret')
    cp.screenshot(path=str(OUT / '17-split-ball.png'))
    cp.evaluate('__pads.get(1).buttons[3].pressed = false; __pads.get(0).buttons[3].pressed = true')
    cp.wait_for_timeout(500)
    check(cp.evaluate('__dday.coop.gunners.map(g => g.id).join()') == 'top,ball', 'two gunners: the ball takes one gunner at a time')
    cp.evaluate('__pads.get(0).buttons[3].pressed = false; __pads.get(1).buttons[3].pressed = true')
    cp.wait_for_timeout(500)
    cp.evaluate('__pads.get(1).buttons[3].pressed = false')
    check(cp.evaluate('__dday.coop.gunners.map(g => g.id).join()') == 'top,tail', 'two gunners: and back up to the tail')
    cp.evaluate('''__dday.battle.wave = 99; __dday.battle.enemies.push({id: 901, kind: 'bf109', hp: 12, p: [0, 120, 900], v: [0, 0, 0.001], state: 'run', passes: 1, aim: [0, 120, 900], t: 0, firing: false, ph: 0});
      Object.assign(__dday.coop.gunners[0].want, {az: 0, el: 0.2}); Object.assign(__dday.coop.gunners[0].aim, {az: 0, el: 0.2});''')
    cp.wait_for_timeout(700)
    cp.screenshot(path=str(OUT / '17-split-arrows.png'))
    check(cp.locator('#arrow0').is_visible(), 'two gunners: the top gunner gets an arrow to a bandit behind them')
    check(not cp.locator('#arrow1').is_visible(), 'two gunners: the tail gunner, who can see them, gets no arrow')
    cp.evaluate('__buzz.length = 0; __dday.coop.buzz(260, 1); __dday.coop.buzz(110)')
    check(cp.evaluate('JSON.stringify(__buzz)') == '[[1,260],[0,110],[1,110]]', 'two gunners: a kill buzzes that phone, a hit buzzes both')
    cp.evaluate('__dday.battle.enemies.length = 0; __dday.battle.damage = 0; __dday.battle.t = 359.5')
    cp.wait_for_function('__dday.S.mode === "results"', timeout=60000)
    cp.wait_for_timeout(400)
    check('Tail gunner' in cp.inner_text('#resRows'), 'two gunners: the report credits each gunner')
    check(not cerr, 'two gunners: no errors ' + ' | '.join(cerr[:3]))
    cp.close()

    # the instruments, the position plates and the interphone must not lie on each other, whatever the window
    for w, h in [(1280, 1024), (1920, 1080), (1024, 640)]:
        wp = b.new_page(viewport={'width': w, 'height': h})
        wp.goto(URL)
        wp.wait_for_function('window.__dday', timeout=60000)
        wp.click('#go')
        wp.wait_for_timeout(3500)
        wp.evaluate('__dday.battle.damage = 80')
        wp.wait_for_timeout(900)
        boxes = wp.evaluate('''() => Object.fromEntries(['#gauges', '#stations', '#calls', '#stName'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return [s, [r.left, r.top, r.right, r.bottom]]; }))''')
        hits = [f'{p}+{q}' for i, p in enumerate(boxes) for q in list(boxes)[i + 1:]
                if boxes[p][0] < boxes[q][2] and boxes[q][0] < boxes[p][2] and boxes[p][1] < boxes[q][3] and boxes[q][1] < boxes[p][3]]
        inside = all(x0 >= 0 and y0 >= 0 and x1 <= w and y1 <= h for x0, y0, x1, y1 in boxes.values())
        wp.screenshot(path=str(OUT / f'16-hud-{w}x{h}.png'))
        check(not hits and inside, f'{w}x{h}: the HUD pieces are on screen and clear of each other {hits}')
        wp.close()

    for name, size in [('phone-wide', (915, 412)), ('phone-tall', (412, 915))]:
        ctx = b.new_context(viewport={'width': size[0], 'height': size[1]}, is_mobile=True, has_touch=True)
        m = ctx.new_page()
        m.goto(URL)
        m.wait_for_timeout(2500)
        m.screenshot(path=str(OUT / f'06-{name}.png'))
        check(m.locator('#pcOnly').is_visible(), f'{name}: the PC ONLY card shows')
        check(m.evaluate('!window.__dday'), f'{name}: the game is not loaded until it is asked for')
        check(m.locator('#anyway').is_visible(), f'{name}: the card offers RUN IT ANYWAY')
        m.tap('#anyway')
        m.wait_for_function('window.__dday', timeout=60000)
        m.wait_for_timeout(1500)
        m.screenshot(path=str(OUT / f'06-{name}-title.png'))
        m.tap('#go')
        m.wait_for_timeout(1500)
        check(m.evaluate('__dday.S.mode') == 'play', f'{name}: run anyway reaches the guns')
        a0 = m.evaluate('__dday.S.want.ball.az')
        cdp = ctx.new_cdp_session(m)
        x, y = size[0] * 0.5, size[1] * 0.45
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
        for i in range(1, 9):
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x + i * 12, 'y': y}]})
            m.wait_for_timeout(60)
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        check(m.evaluate('__dday.S.want.ball.az') > a0 + 0.1, f'{name}: a finger drag swings the guns')
        fb = m.locator('#tFire').bounding_box()
        n0 = m.evaluate('__dday.S.guns.ball.ammo')
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': fb['x'] + fb['width'] / 2, 'y': fb['y'] + fb['height'] / 2}]})
        m.wait_for_timeout(900)
        m.screenshot(path=str(OUT / f'06-{name}-firing.png'))
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        check(m.evaluate('__dday.S.guns.ball.ammo') < n0, f'{name}: holding FIRE fires')
        m.tap('#tPause')
        m.wait_for_timeout(400)
        check(m.evaluate('__dday.S.mode') == 'pause', f'{name}: PAUSE pauses')
        ctx.close()
    b.close()

server.shutdown()
print('frames in', OUT)
sys.exit(1 if bad else 0)
