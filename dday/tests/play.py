# Plays D-Day in headless system Chrome (WebGPU) and saves frames to look at.  py -3 dday/tests/play.py <frames-folder>
import functools, http.server, io, pathlib, sys, tempfile, threading, time
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp(prefix='dday-frames-'))
PART = int(sys.argv[2]) if len(sys.argv) > 2 else 0   # 1: the age question and the raid itself; 2: films, two gunners, screen sizes, phones; 0: all of it
OUT.mkdir(parents=True, exist_ok=True)


class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}

    def log_message(self, *a):
        pass


server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{server.server_address[1]}/dday/'
URL = BASE + '?waves&noclip&nocine&nosky'
bad = []
OURS_SAFE = '__dday.battle.phase === "run" && !__dday.battle.shame && __dday.battle.squad.ships.every(s => s.by !== "you")'
# keep a mount's sight on one of our own aircraft (window.__on), with cool guns, and pull the trigger while window.__shoot is set
TRACK_OURS = '''() => {
  window.__said = [];
  new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.tagName === 'P') __said.push(n.textContent); }).observe(document.querySelector('#calls'), {childList: true});
  window.__shoot = false;
  window.__hold = setInterval(() => {
    const d = __dday, b = d.battle;
    if (b.phase !== 'run') return;
    b.damage = 0;
    const s = b.squad.ships.find(x => x.id === window.__on);
    if (!s || s.state === 'gone') return;
    const coop = d.coop.on, g = coop ? d.coop.gunners[0] : null, pivot = (coop ? 'top' : d.S.station) === 'top' ? [0, 2.25, -4.6] : [0, -3.45, 1.6];
    const q = s.pos.map((c, i) => c - pivot[i]), az = Math.atan2(q[0], -q[2]), el = Math.atan2(q[1], Math.hypot(q[0], q[2]));
    if (coop) { Object.assign(g.want, {az, el}); Object.assign(g.aim, {az, el}); Object.assign(g.gun, {heat: 0, locked: false, ammo: 1000}); __pads.get(0).buttons[0].pressed = window.__shoot; }
    else { d.aimAt(az, el); Object.assign(d.S.guns[d.S.station], {heat: 0, locked: false, ammo: 1000}); d.fire(window.__shoot); }
  }, 30);
}'''


def check(ok, what):
    print('ok  ' if ok else 'FAIL', what, flush=True)
    if not ok:
        bad.append(what)


def diff(a, b, box=None, bright=None):
    from PIL import Image, ImageChops, ImageStat
    x, y = (Image.open(io.BytesIO(k)).convert('L').crop(box) for k in (a, b))
    d = ImageChops.subtract(y, x)
    if bright:
        return sum(d.histogram()[bright:])
    return ImageStat.Stat(d).mean[0]


def jam(page):
    # the tail guns have just jammed: the film, the line, a fumble, the wait, and clearing it by real keys and by the real mouse
    g = '__dday.S.guns.tail'
    page.wait_for_function('!document.querySelector("#jam").hidden', timeout=5000)
    check('GUN JAMMED' in page.inner_text('#jam'), 'a jam puts the gearbox up, on a plate')
    # the call plate lives 5.5 s and a starved page can miss it: the crew has made the call once the gun is marked as called
    page.wait_for_function(g + '.called', timeout=20000)
    check(True, "and the gunner swears it is jammed (one of several lines)")
    try: page.wait_for_function('__dday.voice.stats.played.includes("jam")', timeout=20000)
    except Exception: pass
    check(page.evaluate('__dday.voice.stats.played.includes("jam")'), 'with a crewman from the 1944 film shouting on the headset under it ' + page.evaluate('JSON.stringify({audio: __dday.voice.state, loaded: __dday.voice.loaded(), of: __dday.voice.clips.length, dropped: __dday.voice.stats.dropped, played: __dday.voice.stats.played.slice(-4), fps: Math.round(__dday.S.fps)})'))
    page.wait_for_function('(v => v.readyState >= 2 && !v.paused && v.currentTime > 1)(document.querySelector("#jam video"))', timeout=15000)
    check(True, 'with the film of a gunner on the malfunction range running')
    page.screenshot(path=str(OUT / '04b-jammed.png'))
    page.wait_for_timeout(5500)
    n0 = page.evaluate(g + '.ammo')
    page.keyboard.down('Space')
    page.wait_for_timeout(700)
    page.keyboard.up('Space')
    check(page.evaluate(f'{g}.locked && {g}.heat < 0.2 && {g}.ammo === {n0}'), 'waiting does not fix it: cold, and it still will not fire')
    page.keyboard.down('ShiftLeft')
    # the pedal goes down at game speed (frame time is capped at 50 ms), so on a slow page 450 ms is not enough: wait until the clutch is in
    try: page.wait_for_function(g + '.jam && ' + g + '.jam.pedal >= 0.95', timeout=10000)
    except Exception: pass
    page.wait_for_timeout(150)
    page.keyboard.press('KeyS')
    try: page.wait_for_function(g + '.jam.step === 1', timeout=5000)
    except Exception: pass
    check(page.evaluate(g + '.jam.step') == 1, 'Shift is the clutch and S takes the lever out of gear')
    page.screenshot(path=str(OUT / '04c-jam-lever.png'))
    page.keyboard.up('ShiftLeft')
    page.wait_for_timeout(600)
    page.keyboard.press('KeyD')
    try: page.wait_for_function(f'{g}.jam.step === 0 && __dday.sound.stats.jam.grind === 1', timeout=5000)
    except Exception: pass
    check(page.evaluate(f'{g}.jam.step === 0 && __dday.sound.stats.jam.grind === 1') and 'grinding' in page.inner_text('#jam p').lower(), 'a fumble: the lever without the clutch grinds and loses the step')
    page.screenshot(path=str(OUT / '04d-jam-grind.png'))
    page.keyboard.press('Digit2')
    page.wait_for_timeout(1500)
    check(page.evaluate('__dday.S.station === "top" && document.querySelector("#jam").hidden'), 'he can leave a jammed gun for another')
    page.keyboard.press('Digit3')
    page.wait_for_timeout(1500)
    check(page.evaluate(f'{g}.locked && !document.querySelector("#jam").hidden'), 'and the jam is waiting when he comes back')
    page.keyboard.down('ShiftLeft')
    page.wait_for_timeout(450)
    for k in ['KeyS', 'KeyD', 'KeyS']:
        page.keyboard.press(k)
        page.wait_for_timeout(420)
    check(page.evaluate(g + '.jam.step') == 3 and 'clutch out' in page.inner_text('#jam p').lower(), 'out of gear, across the gate, down into clear')
    page.screenshot(path=str(OUT / '04e-jam-clutch-out.png'))
    check(page.evaluate(g + '.locked'), 'and it is not clear until the clutch is out')
    page.keyboard.up('ShiftLeft')
    page.wait_for_function(f'!{g}.locked', timeout=5000)
    page.wait_for_timeout(300)
    check(page.evaluate('document.querySelector("#jam").hidden && __dday.sound.stats.jam.clack === 1'), 'clutch out: a clack, and the plate is gone')
    page.keyboard.down('Space')
    page.wait_for_timeout(700)
    page.keyboard.up('Space')
    check(page.evaluate(g + '.ammo') < n0, 'and the guns fire again')
    # the same with the mouse: right button for the clutch, the mouse itself for the lever
    page.evaluate(g + '.locked = true; ' + g + '.heat = 1')
    page.wait_for_timeout(500)
    a0 = page.evaluate('({...__dday.S.want.tail})')
    page.mouse.move(640, 360)
    page.wait_for_timeout(200)
    a0 = page.evaluate('({...__dday.S.want.tail})')
    page.mouse.down(button='right')
    page.wait_for_timeout(450)
    x, y = 640, 360
    for dx, dy in [(0, 1), (1, 0), (0, 1)]:
        for _ in range(4):
            x += dx * 20
            y += dy * 20
            page.mouse.move(x, y)
            page.wait_for_timeout(40)
        page.wait_for_timeout(450)
    st = page.evaluate(g + '.jam.step')
    a1 = page.evaluate('({...__dday.S.want.tail})')
    page.mouse.up(button='right')
    check(st == 3, f'the right button is a clutch too, and the mouse drags the lever through the gate ({st})')
    check(abs(a1['az'] - a0['az']) < 0.02 and abs(a1['el'] - a0['el']) < 0.02, 'and the guns hold still while he does it')
    page.wait_for_function(f'!{g}.locked', timeout=5000)
    check(True, 'let go, and they are clear')
    # and on a gamepad: left trigger and left stick
    page.evaluate("""() => { window.__gp = {axes: [0, 0, 0, 0], buttons: Array.from({length: 17}, () => ({pressed: false}))};
      window.__gpWas = navigator.getGamepads.bind(navigator); navigator.getGamepads = () => [__gp];
      __dday.S.guns.tail.locked = true; }""")
    page.wait_for_timeout(400)
    page.evaluate('__gp.buttons[6].pressed = true')
    page.wait_for_timeout(450)
    for x, y in [(0, 1), (1, 0), (0, 1)]:
        page.evaluate('a => { __gp.axes[0] = a[0]; __gp.axes[1] = a[1]; }', [x, y])
        page.wait_for_timeout(250)
        page.evaluate('__gp.axes[0] = 0; __gp.axes[1] = 0')
        page.wait_for_timeout(300)
    page.evaluate('__gp.buttons[6].pressed = false')
    page.wait_for_function(f'!{g}.locked', timeout=5000)
    check(True, 'a gamepad clears it: left trigger for the clutch, left stick for the lever')
    page.evaluate('navigator.getGamepads = __gpWas')
    page.wait_for_timeout(300)


def feel(page):
    # being hit, the smoke and the glint, each read off the picture the player gets; the battle is held still for it
    check(page.evaluate('__dday.hits.count') > 0, 'fighters firing on us punch hits into the turret')
    page.evaluate('__dday.S.mode = "look"; __dday.battle.enemies.length = 0; __dday.battle.wave = 99; __dday.hits.clear(); __dday.combat.clear(); __dday.aimAt(0.7, 0.45)')
    page.wait_for_timeout(2500)
    a0 = page.screenshot()
    page.wait_for_timeout(300)
    a = page.screenshot()
    seen = page.evaluate("""() => { const c = __dday.camera, p = c.position.clone().set(-400, 0, -100).applyMatrix4(c.matrixWorld);
      __dday.hits.hit(p.toArray(), 1); return __dday.hits.last; }""")
    kick = page.evaluate('new Promise(r => setTimeout(() => r(__dday.hits.kick()), 20))')
    page.wait_for_timeout(60)
    # the light is short and a busy computer takes its time over a picture: the brightest of those taken within 0.3 s
    L, R, t0, shots = (0, 280, 420, 720), (860, 0, 1280, 480), time.time(), []
    while not shots or time.time() - t0 < .3: shots.append(page.screenshot())
    b = max(shots, key=lambda k: diff(a, k, L, 90)); (OUT / '07b-hit-from-the-left.png').write_bytes(b)
    # the sky twinkles, so each side is measured against two frames with no hit in them
    left, right = diff(a, b, L, 90) - diff(a0, a, L, 90), max(0, diff(a, b, R, 90) - diff(a0, a, R, 90))
    check(abs(abs(seen['angle']) - 3.1416) < 0.15 and left > 400 and left > 4 * right, f'fire from the left punches holes of light into the left of the frame ({left} bright px left, {right} right)')
    check(sum(map(abs, kick)) > 0.001 and seen['amp'] > 0.03, f'and jolts the sight ({seen["amp"]:.3f} rad for a full hit)')
    soft = page.evaluate('(__dday.hits.clear(), __dday.hits.hit([0, 500, 0], 0.2), __dday.hits.last.amp)')
    check(soft < seen['amp'] / 2, 'a single round jolts it far less')
    page.evaluate('__dday.hits.clear(); __dday.aimAt(0.7, 0.45)')
    page.wait_for_timeout(2500)
    a = page.screenshot()
    page.wait_for_timeout(900)
    a2 = page.screenshot()
    page.evaluate("""() => { const c = __dday.camera; window.__puff = c.position.clone().set(0, 0, -110).applyMatrix4(c.matrixWorld); __dday.combat.puff(__puff.toArray(), 22, 4); window.__puffT = __dday.S.t; }""")
    page.wait_for_timeout(1500)
    # the puff drifts back at 42 m/s and a busy computer takes its time over a picture: look all along the way it went between just before and just after
    where = '(() => { const q = __puff.clone(); q.z += 42 * (__dday.S.t - __puffT); q.project(__dday.camera); return [(q.x + 1) * 640, (1 - q.y) * 360]; })()'
    p0 = page.evaluate(where)
    b = page.screenshot(path=str(OUT / '07c-smoke-puff.png'))
    p1 = page.evaluate(where)
    from PIL import Image, ImageStat
    lum = lambda k, box: ImageStat.Stat(Image.open(io.BytesIO(k)).convert('L').crop(box)).mean[0]
    spots = []
    for f in (0, .25, .5, .75, 1):
        x, y = (min(hi, max(80, int(p0[n] + (p1[n] - p0[n]) * f))) for n, hi in ((0, 1200), (1, 640)))
        box = (x - 70, y - 70, x + 70, y + 70); spots.append((abs(lum(b, box) - lum(a2, box)), abs(lum(a2, box) - lum(a, box)), x, y))
    puffed, still, x, y = max(spots, key=lambda q: q[0] - q[1])
    check(puffed > still + 2, f'a baked smoke puff is drawn by WebGPU ({puffed:.1f} against {still:.1f} for an empty sky, at {x},{y}; it went from {p0} to {p1})')
    page.evaluate('__dday.combat.clear()')
    page.evaluate("""() => { const c = __dday.camera, q = c.position.clone().set(90, 40, -1500).applyMatrix4(c.matrixWorld);
      __dday.combat.forceGlint = 0;
      __dday.battle.enemies.push({id: 950, kind: 'bf109', hp: 12, p: q.toArray(), v: [3, 0, 0], state: 'run', passes: 1, aim: [0, 0, 0], t: 0, firing: false, ph: 0}); }""")
    page.wait_for_timeout(2500)
    a = page.screenshot(path=str(OUT / '07d-glint-off.png'))
    at = page.evaluate("""() => { const c = __dday.camera, q = c.position.clone().fromArray(__dday.battle.enemies[0].p).project(c); __dday.combat.forceGlint = 1; return [(q.x + 1) * 640, (1 - q.y) * 360]; }""")
    page.wait_for_timeout(500)
    b = page.screenshot(path=str(OUT / '07e-glint-on.png'))
    box = (int(at[0]) - 40, int(at[1]) - 40, int(at[0]) + 40, int(at[1]) + 40)
    lit = diff(a, b, box, 60)
    check(lit > 25, f'a fighter 1.5 km off glints where he is ({lit} px brighter)')
    share = page.evaluate("""async () => { const {glintFlash} = await import('./js/combat.js'); let lit = 0;
      for (let ph = 0; ph < 7; ph += 0.5) for (let t = 0; t < 120; t += 0.02) lit += glintFlash(t, ph) > 0.2;
      return lit / (14 * 6000); }""")
    check(0.04 < share < 0.2, f'and only now and then: he shows for {share:.0%} of the time')
    page.evaluate('__dday.combat.forceGlint = null; __dday.battle.enemies.length = 0; __dday.combat.clear(); __dday.S.mode = "play"')
    page.wait_for_timeout(400)


with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True,
                          args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    if PART != 2:
        # the age gate: before anything loads, on a PC and on a phone, and remembered
        ctx = b.new_context(viewport={'width': 1280, 'height': 720})
        ag = ctx.new_page()
        ag.goto(URL)
        ag.wait_for_timeout(2500)
        ag.screenshot(path=str(OUT / '00-age-gate.png'))
        check(ag.locator('#age').is_visible() and '18 or over' in ag.inner_text('#age'), 'a first visit is asked whether you are 18 or over')
        check(ag.evaluate('!window.__dday && !performance.getEntriesByType("mark").some(m => m.name.startsWith("dday ")) && document.body.dataset.mode === "age"'), 'and nothing of the game runs or shows before the answer (its files may be fetched)')
        ag.click('#ageYes')
        ag.wait_for_function('window.__dday && window.__warmDone', timeout=180000)
        check(not ag.locator('#age').is_visible(), 'I AM 18 OR OVER loads the game')
        ag.reload()
        ag.wait_for_function('window.__dday && window.__warmDone', timeout=180000)
        check(not ag.locator('#age').is_visible(), 'and the answer is remembered')
        ctx.close()
        ctx = b.new_context(viewport={'width': 915, 'height': 412}, is_mobile=True, has_touch=True)
        ag = ctx.new_page()
        ag.goto(URL)
        ag.wait_for_timeout(1500)
        ag.screenshot(path=str(OUT / '00-age-gate-phone.png'))
        check(ag.locator('#age').is_visible() and not ag.locator('#pcOnly').is_visible(), 'on a phone the age gate comes before the PC ONLY card')
        ag.tap('#ageYes')
        ag.wait_for_timeout(600)
        ag.wait_for_function('window.__dday && window.__warmDone', timeout=180000)
        check(not ag.locator('#pcOnly').is_visible(), 'and a phone then goes straight in, no PC ONLY card')
        ctx.close()
        ctx = b.new_context(viewport={'width': 1280, 'height': 720})
        ag = ctx.new_page()
        ag.goto(URL)
        ag.wait_for_timeout(1500)
        ag.click('#ageNo')
        ag.wait_for_url('**/arcade/**', timeout=15000)
        check('/arcade/' in ag.url, 'LEAVE goes back to the arcade')
        ctx.close()
    # everything below has answered it already
    ADULT = "try { localStorage.setItem('dday-18', '1') } catch {}"
    _page, _context = b.new_page, b.new_context

    def new_page(**kw):
        q = _page(**kw)
        q.add_init_script(ADULT)
        return q

    def new_context(**kw):
        c = _context(**kw)
        c.add_init_script(ADULT)
        return c
    b.new_page, b.new_context = new_page, new_context

    if PART != 2:
        page = b.new_page(viewport={'width': 1280, 'height': 720})
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        page.goto(URL)
        try:
            page.wait_for_function('window.__dday && window.__warmDone', timeout=180000)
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
        page.wait_for_function('window.__dday && window.__warmDone', timeout=180000)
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
        page.wait_for_function('(p => p.total > 0 && p.loaded + p.failed.length >= p.total)(__dday.sound.probe())', timeout=30000)
        pr = page.evaluate('__dday.sound.probe()')
        check(not pr['failed'] and set(pr['loops']) == {'engine', 'guns', 'wind', 'hiss', 'rattle', 'flak', 'rain'}, f'every recorded take and loop loaded {pr}')
        check(page.evaluate('__dday.sound.level()') > 0.005, 'the engines can be heard')
        check(page.evaluate('(p => p.wind > 0.2 && p.hiss > 0.2 && p.rattle > 0.1 && p.guns < 0.05)(__dday.sound.probe().loops)'), 'wind, radio hiss and the airframe run under the engines')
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

        check(page.evaluate('__dday.S.station') == 'top', 'a run opens in the top turret, facing the first bandits')
        check(page.evaluate('__dday.sight.kind') == 'k4', 'the top turret carries the Sperry K-4 sight')
        page.wait_for_function('__dday.battle.enemies.length > 0', timeout=30000)
        page.wait_for_timeout(2500)
        check(page.locator('.bandit:not([hidden])').count() > 0, 'the fighters in view are marked, so they can be found at night')
        page.keyboard.press('Digit1')
        page.wait_for_timeout(1300)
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
        check(hot, 'a long burst overheats the barrels and jams the guns')
        jam(page)
        check(page.evaluate(OURS_SAFE), 'none of that firing was into our own box')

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
        check(page.evaluate(OURS_SAFE), 'and do it without shooting down one of ours')
        page.evaluate('clearInterval(__track); __dday.fire(false); __dday.aimAt(2.9, 0.2)')
        page.wait_for_timeout(700)
        page.screenshot(path=str(OUT / '10-arrow.png'))

        feel(page)

        # flak over the coast
        page.evaluate('__dday.battle.wave = 99; __dday.battle.enemies.length = 0; __dday.battle.t = 318; __dday.battle.damage = 10; __dday.aimAt(2.4, 0.3)')
        page.wait_for_timeout(5000)
        page.screenshot(path=str(OUT / '11-flak.png'))

        page.evaluate('__dday.battle.wave = 1; __dday.battle.enemies.length = 0; __dday.battle.lull = 0; __dday.battle.t = 25')
        page.wait_for_timeout(600)
        page.screenshot(path=str(OUT / '10b-skip.png'))
        check(page.locator('#skip').is_visible(), 'a clear sky offers NEXT CONTACT')
        page.keyboard.press('KeyN')
        page.wait_for_timeout(500)
        check(page.evaluate('__dday.battle.t > 50 && __dday.battle.t < 56'), 'N skips to just before the next wave')

        # fighters out of this mount's reach: somebody says which gun, and its plate lights
        page.keyboard.press('Digit1')
        page.wait_for_timeout(1300)
        page.evaluate('''() => {
          window.__calls = [];
          window.__ear = new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.tagName === 'P') __calls.push(n.textContent); });
          __ear.observe(document.querySelector('#calls'), {childList: true});
          __dday.voice.sender.wait = 0; __dday.voice.sender.told = null;
          window.__at = [0, 800, -700];
          window.__pin = setInterval(() => { const b = __dday.battle; b.wave = 99; b.damage = 0; b.lull = 0; b.enemies.length = 0;
            if (__at) b.enemies.push({id: 950, kind: 'bf109', hp: 99, p: [...__at], v: [0.01, 0, 0], state: 'run', passes: 9, aim: [0, 0, 0], t: 0, firing: false, ph: 0, prey: null}); }, 15);
        }''')
        page.wait_for_function('__calls.some(t => /top gun|top turret/i.test(t))', timeout=15000)
        check(page.evaluate('[...document.querySelectorAll("#stations button.call")].map(b => b.dataset.st).join()') == 'top', 'a fighter above a ball gunner: get to the top gun, and the TOP plate lights')
        page.wait_for_timeout(2500)
        check(page.evaluate('__calls.filter(t => /top gun|top turret/i.test(t)).length') == 1, 'and it is said once, not every frame')
        page.screenshot(path=str(OUT / '10c-get-to-the-top.png'))
        page.keyboard.press('Digit2')
        page.wait_for_function('__calls.some(t => t.includes("Roger"))', timeout=10000)
        check(page.evaluate('!document.querySelector("#stations button.call")'), 'he goes, gets a Roger, and the plate goes out')
        page.evaluate('__calls.length = 0; __at = [300, -800, 100]; __dday.voice.sender.wait = 0')
        page.wait_for_function('__calls.some(t => /underneath|under us|ball turret/i.test(t))', timeout=15000)
        check(page.evaluate('document.querySelector("#stations button.call")?.dataset.st') == 'ball', 'one underneath a top gunner: switch to the ball')
        page.keyboard.press('Digit1')
        page.wait_for_timeout(1300)
        page.evaluate('__calls.length = 0; __at = [0, 500, 900]; __dday.voice.sender.wait = 0')
        page.wait_for_function('__calls.some(t => /rear gunner|to the tail|the tail guns/i.test(t))', timeout=15000)
        check(page.evaluate('document.querySelector("#stations button.call")?.dataset.st') == 'tail', 'high behind a ball gunner: switch to rear gunner')
        page.keyboard.press('Digit3')
        page.wait_for_timeout(1500)
        page.evaluate('__at = null')
        page.wait_for_timeout(400)
        page.evaluate('clearInterval(__pin); __ear.disconnect()')

        # the crew's recordings, through the headset
        page.wait_for_function('__dday.voice.loaded() === __dday.voice.clips.length && __dday.voice.loaded() > 15', timeout=20000)
        check(page.evaluate('__dday.voice.state') == 'running', 'the interphone recordings are loaded and the headset is live')
        page.evaluate('''() => { window.__n0 = __dday.voice.stats.played.length;
          window.__pin = setInterval(() => { const b = __dday.battle; b.wave = 99; b.damage = 0; b.lull = 0; b.enemies.length = 0;
            b.enemies.push({id: 951, kind: 'fw190', hp: 99, p: [-900, 0, 0], v: [0.01, 0, 0], state: 'run', passes: 9, aim: [0, 0, 0], t: 0, firing: false, ph: 0, prey: null}); }, 15);
        }''')
        page.wait_for_function('__dday.voice.stats.played.slice(__n0).includes("nine")', timeout=30000)
        check(page.evaluate('[...document.querySelectorAll("#calls p")].some(p => /nine o.clock, coming around/i.test(p.textContent))'), "a fighter at nine o'clock is called nine o'clock, out loud and on the plate")
        page.keyboard.press('KeyP')
        page.wait_for_timeout(500)
        check(page.evaluate('__dday.voice.state') == 'suspended', 'pause holds the voices')
        page.click('#resume')
        page.wait_for_timeout(500)
        check(page.evaluate('__dday.voice.state') == 'running', 'and they come back with the guns')
        page.keyboard.press('KeyM')
        page.evaluate('window.__n1 = __dday.voice.stats.played.length')
        page.wait_for_timeout(3500)
        check(page.evaluate('__dday.voice.stats.played.length === __n1'), 'muted, nobody keys a mic')
        page.keyboard.press('KeyM')
        page.evaluate('clearInterval(__pin); __dday.battle.enemies.length = 0')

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
        check(not page.locator('#retry').is_visible(), 'and nothing to try again')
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
        # not the whole raid again: from where the last attack came in, with what was shot down so far
        check(page.locator('#retry').is_visible(), 'a lost ship offers the last wave again')
        page.click('#retry')
        page.wait_for_timeout(800)
        lw = page.evaluate('({mode: __dday.S.mode, phase: __dday.battle.phase, wave: __dday.battle.wave, foes: __dday.battle.enemies.length, damage: __dday.battle.damage, ammo: __dday.S.guns.top.ammo})')
        check(lw['mode'] == 'play' and lw['phase'] == 'run' and lw['wave'] == 1 and lw['foes'] > 0 and lw['damage'] < 40 and lw['ammo'] > 1000, f'and it takes the raid up again there {lw}')
        page.evaluate('__dday.battle.damage = 101')
        page.wait_for_function('__dday.S.mode === "results"', timeout=30000)
        page.wait_for_timeout(500)
        page.click('#resQuit')
        page.wait_for_timeout(500)
        check(page.evaluate('__dday.S.mode') == 'title', 'stand down goes back to the title')

        # a squadmate goes down to the flak: hit, burning, falling with her chutes out, gone
        page.click('#go')
        page.wait_for_timeout(800)
        page.keyboard.press('Digit2')
        page.wait_for_timeout(1300)
        page.evaluate(TRACK_OURS)
        page.evaluate('window.__on = 4; __dday.battle.wave = 99; __dday.battle.t = 240; __dday.battle.squad.plan.length = 0')
        page.wait_for_timeout(700)
        page.evaluate('''() => { const q = __dday.battle.squad; q.rnd = () => 0.3; q.next = 0; q.gap = 0; q.plan.push({t: 0, cause: 'flak', fate: 'burn'}); }''')
        page.wait_for_function('__dday.battle.squad.ships.some(s => s.state === "hit")', timeout=10000)
        vic = page.evaluate('(() => { const s = __dday.battle.squad.ships.find(s => s.state === "hit"); window.__on = s.id; return [s.id, s.name]; })()')
        ship = f'__dday.battle.squad.ships[{vic[0]}]'
        page.wait_for_function(f'{ship}.t > 2.6', timeout=20000)
        page.screenshot(path=str(OUT / '18a-squad-hit.png'))
        check(page.evaluate('n => __said.some(t => t.startsWith(n.toUpperCase()))', vic[1]), f'a bomber hit by flak calls it on the interphone ({vic[1]})')
        page.wait_for_function(f'{ship}.state === "fire" && {ship}.t > 2.6', timeout=20000)
        page.screenshot(path=str(OUT / '18b-squad-fire.png'))
        page.wait_for_function(f'{ship}.state === "falling"', timeout=20000)
        page.keyboard.press('Digit1')
        page.wait_for_function(f'{ship}.t > 5.6', timeout=20000)
        page.screenshot(path=str(OUT / '18c-squad-falling.png'))
        page.wait_for_function(f'{ship}.state === "gone"', timeout=40000)
        page.wait_for_timeout(500)
        check(page.evaluate('n => __said.some(t => /chute/i.test(t) && t.includes(n))', vic[1]), 'she falls out of formation, goes down, and somebody counts her chutes')
        check(page.evaluate(f'!__dday.friends[{vic[0]}].g.visible'), 'and she is gone from the sky')
        page.keyboard.press('Digit2')
        page.wait_for_timeout(1300)
        page.evaluate('''() => { const q = __dday.battle.squad; window.__on = 3; q.gap = 999; q.plan.push({t: 0, cause: 'flak', fate: 'explode'}); }''')
        page.wait_for_timeout(700)
        page.evaluate('__dday.battle.squad.gap = 0')
        page.wait_for_function('__dday.battle.squad.next === 2', timeout=10000)
        two = page.evaluate('(() => { const s = __dday.battle.squad.ships.find(s => s.state === "hit" || s.state === "fire"); window.__on = s.id; return s.id; })()')
        page.wait_for_function(f'__dday.battle.squad.ships[{two}].state === "gone"', timeout=30000)
        page.wait_for_timeout(350)
        page.screenshot(path=str(OUT / '18d-squad-explodes.png'))
        check(page.evaluate('__said.some(t => /blew up|just gone|came apart/.test(t))'), 'another blows up in formation, and it is called')
        page.evaluate('__dday.battle.t = 359.5')
        page.wait_for_function('__dday.S.mode === "results"', timeout=60000)
        page.wait_for_timeout(500)
        page.screenshot(path=str(OUT / '18e-bombers-lost.png'))
        check('Bombers lost\n2' in page.inner_text('#resRows').replace('\t', '\n').replace('\n\n', '\n'), 'the report counts the bombers lost')
        page.evaluate('clearInterval(__hold)')

        # your own guns: a warning first, then she goes down and takes you with her
        page.click('#again')
        page.wait_for_timeout(800)
        page.keyboard.press('Digit2')
        page.wait_for_timeout(1300)
        page.evaluate(TRACK_OURS)
        page.evaluate('window.__on = 4; __dday.battle.wave = 99; __dday.battle.t = 40; __dday.battle.squad.plan.length = 0')
        page.wait_for_timeout(700)
        page.evaluate('window.__shoot = true')
        page.wait_for_function('__said.some(t => t.includes("Check your fire"))', timeout=20000)
        page.evaluate('window.__shoot = false')
        page.wait_for_timeout(300)
        page.screenshot(path=str(OUT / '19a-check-your-fire.png'))
        check(page.evaluate('__dday.battle.phase') == 'run', 'a few rounds into one of ours get an angry call and nothing worse')
        # sustained fire into our own side ends it with the traitor card (traitor.js: 70 hits on our ships); the filmed shot-down ending needs a rarer single kill
        page.evaluate('window.__shoot = true')
        page.wait_for_function('__dday.S.mode === "traitor"', timeout=60000)
        page.evaluate('window.__shoot = false; __dday.fire(false)')
        page.wait_for_timeout(3600)
        page.screenshot(path=str(OUT / '19d-traitor.png'))
        check(page.locator('#traitor').is_visible() and 'traitor' in page.inner_text('#traitor').lower() and page.locator('#traitor .btn').is_visible(), 'keep firing into a squadmate and one of your own crew ends it, with TRY AGAIN')
        page.evaluate('clearInterval(__hold)')
        st = page.evaluate('__dday.sound.stats')
        check(all(st[k] > 0 for k in ['gun', 'flak', 'boom', 'radio', 'hit', 'hurt', 'bars', 'clips']), f'guns, flak, explosions, hits on them, hits on us, the interphone and the music all sounded {st}')
        print('fps', round(page.evaluate('__dday.S.fps'), 1))
        sys.path.insert(0, str(pathlib.Path(__file__).parent)); from tracershare import share; red, shot, hot = share(b, BASE, OUT); check(red <= 3 and shot > 5 and hot, f'at full fire, with three fighters firing at us, tracers cover at most {red:.2f} % of the screen (limit 3), {shot} of ours in the air')
        check(not errors, 'no errors on the page: ' + ' | '.join(errors[:5]))
        page.close()

    if PART != 1:
        # the segues: the intro plays and skips, and a segue in the middle of a run leaves the run exactly as it was
        sp = b.new_page(viewport={'width': 1280, 'height': 720})
        serr = []
        sp.on('pageerror', lambda e: serr.append(str(e)))
        sp.goto(BASE + '?waves&noclip&nosky')
        sp.wait_for_function('window.__dday && window.__warmDone', timeout=180000)
        sp.wait_for_timeout(2000)
        sp.click('#go')
        sp.wait_for_function('__dday.cine.name === "intro" && __dday.cine.t > 2.5', timeout=30000)
        sp.screenshot(path=str(OUT / '20a-intro.png'))
        check(sp.evaluate('__dday.S.mode === "cine" && __dday.battle.t === 0 && __dday.battle.enemies.length === 0'), 'segues: the run opens on the intro, with the battle held')
        check(sp.evaluate('getComputedStyle(document.querySelector("#gauges")).visibility === "hidden" && getComputedStyle(document.querySelector("#sight")).visibility === "hidden"'), 'segues: no instruments or sight over the film')
        sp.keyboard.press('Space')
        sp.wait_for_timeout(900)
        check(sp.evaluate('!__dday.cine.on && __dday.S.mode === "play" && __dday.battle.t > 0'), 'segues: a key skips the intro and the run starts')
        check(sp.evaluate('__dday.S.station === "top" && __dday.S.guns.top.ammo === 1100'), 'segues: at the top guns, and the key that skipped fired nothing')
        check(sp.evaluate('getComputedStyle(document.querySelector("#gauges")).visibility === "visible"'), 'segues: the instruments come back')
        SNAP = 'JSON.stringify([__dday.battle, __dday.S.station, __dday.S.aim, __dday.S.want, __dday.S.guns, __dday.S.t])'
        sp.evaluate("""() => { const b = __dday.battle; b.wave = 99; b.t = 151; b.damage = 23;
          b.enemies.push({id: 960, kind: 'bf109', hp: 7, p: [300, 400, -1500], v: [0, 0, 180], state: 'run', passes: 2, aim: [0, 0, 0], t: 0, firing: false, ph: 1, prey: null}); }""")
        sp.wait_for_function('__dday.cine.name === "storm"', timeout=15000)
        before = sp.evaluate(SNAP)
        sp.wait_for_timeout(1800)
        sp.screenshot(path=str(OUT / '20b-into-the-storm.png'))
        check(sp.evaluate(SNAP) == before, 'segues: while one plays no clock runs, nobody moves and nothing is hurt')
        after = sp.evaluate('(__dday.cine.finish(), ' + SNAP + ')')
        check(after == before, 'segues: and afterwards the run is exactly as it was: battle, gun, aim, ammo, fighters, timers')
        sp.wait_for_timeout(500)
        sp.evaluate('__dday.battle.enemies.length = 0; __dday.battle.damage = 0')
        sp.keyboard.press('Digit1')
        sp.wait_for_function('__dday.cine.name === "swap"', timeout=5000)
        check(sp.evaluate('__dday.S.station') == 'ball', 'segues: changing guns is a camera move')
        sp.wait_for_function('!__dday.cine.on && __dday.S.mode === "play"', timeout=15000)
        check(True, 'segues: and it ends by itself at the new guns')
        sp.evaluate('__dday.battle.t = 226.5')
        sp.wait_for_function('__dday.cine.name === "city"', timeout=15000)
        check(True, 'segues: the city gets its reveal')
        sp.wait_for_timeout(700)
        sp.mouse.click(640, 360)
        sp.wait_for_function('!__dday.cine.on', timeout=5000)
        check(True, 'segues: and a click skips it')
        sp.wait_for_timeout(400)
        sp.evaluate("""() => { const b = __dday.battle; b.damage = 0; b.kills++; b.downed.push('fw190');
          b.enemies.push({id: 961, kind: 'fw190', hp: 0, p: [-260, 70, -240], v: [120, -10, 90], state: 'down', fallT: 0, passes: 1, aim: [0, 0, 0], t: 0, firing: false, ph: 1}); }""")
        sp.wait_for_function('__dday.cine.name === "kill"', timeout=15000)
        check(True, 'segues: the first fighter down is followed down')
        sp.wait_for_function('!__dday.cine.on', timeout=30000)
        sp.wait_for_timeout(400)
        sp.evaluate('__dday.battle.damage = 0; __dday.battle.enemies.length = 0; __dday.battle.t = 359.7')
        sp.wait_for_function('__dday.cine.name === "victory"', timeout=60000)
        check(sp.evaluate('__dday.S.mode === "cine" && __dday.battle.phase === "won"'), 'segues: the turn for home comes after the bombs and before the report')
        sp.wait_for_function('__dday.S.mode === "results"', timeout=30000)
        check(sp.inner_text('#resTitle').upper() == 'BOMBS ON TARGET', 'segues: and the report follows it')
        check(not serr, 'segues: no errors ' + ' | '.join(serr[:3]))
        sp.close()

        # the newsreel: real film before the run, the clock held, skippable by key and by click
        fp = b.new_page(viewport={'width': 1280, 'height': 720})
        ferr = []
        fp.on('pageerror', lambda e: ferr.append(str(e)))
        fp.on('console', lambda m: ferr.append(m.text) if m.type == 'error' else None)
        fp.goto(BASE + '?waves&nocine&film')
        seen = fp.wait_for_function('(v => v && v.currentTime > 1.6 && [v.muted, v.loop, v.paused].join())(document.querySelector("#smoke video"))', timeout=120000).json_value()
        fp.screenshot(path=str(OUT / '00-loading-smoke.png'), timeout=120000)
        check(seen == 'true,true,false', 'loading: a muted looping film of an airman smoking plays while the game loads')
        fp.wait_for_function('window.__dday && window.__warmDone', timeout=180000)
        fp.wait_for_function('!document.querySelector("#smoke")', timeout=15000)
        check(fp.locator('#go').is_visible(), 'loading: the title takes over once the game is ready and the film has played')
        held = []
        fp.route('**/js/main.js', lambda r: held.append(r))
        fp.reload(wait_until='commit')
        fp.wait_for_function('document.querySelector("#smoke video")?.currentTime > 0.3', timeout=30000)
        check(fp.evaluate('document.querySelector("#smoke .btn").hidden && /loading/i.test(document.querySelector("#smoke b").textContent) && !!document.querySelector("#smoke .bar")'), 'loading: while the game loads it says LOADING with a bar and offers nothing to skip')
        fp.keyboard.press('Space'); fp.keyboard.press('Enter')
        fp.wait_for_timeout(400)
        check(fp.evaluate('!!document.querySelector("#smoke") && !window.__dday'), 'loading: keys do nothing before the game is ready')
        held.pop().continue_()
        fp.wait_for_function('!!window.__dday', timeout=60000)
        check(fp.evaluate('!document.querySelector("#smoke") || !document.querySelector("#smoke .btn").hidden'), 'loading: CONTINUE shows once the game is ready')
        fp.unroute('**/js/main.js')
        fp.wait_for_function('window.__dday && window.__warmDone', timeout=180000)
        fp.wait_for_timeout(1500)
        fp.click('#go')
        fp.wait_for_function('document.querySelector("#reel video").currentTime > 1.2', timeout=15000)
        fp.screenshot(path=str(OUT / '18-newsreel.png'))
        check(fp.evaluate('__dday.S.mode') == 'clip' and fp.locator('#reel .btn').is_visible(), 'newsreel: MAN THE GUNS plays the film, with a SKIP plate')
        check(fp.evaluate('__dday.battle.t') == 0, 'newsreel: the game clock does not run under the film')
        fp.keyboard.press('Space')
        fp.wait_for_timeout(900)
        check(fp.evaluate('__dday.S.mode === "play" && __dday.battle.t > 0 && document.querySelector("#reel video").paused'), 'newsreel: Space skips to the run')
        check(fp.evaluate('!!document.pointerLockElement'), 'newsreel: the run has the mouse after the film')
        fp.evaluate('__dday.pause()')
        fp.wait_for_timeout(1500)
        fp.click('#quit')
        fp.wait_for_timeout(1500)
        fp.click('#go')
        fp.wait_for_timeout(1200)
        check(fp.evaluate('__dday.S.mode') == 'clip', 'newsreel: it plays again from the title')
        fp.mouse.click(640, 360)
        fp.wait_for_timeout(700)
        check(fp.evaluate('__dday.S.mode') == 'play', 'newsreel: a click skips it')
        fp.evaluate('__dday.battle.damage = 101')
        fp.wait_for_function('__dday.S.mode === "results"', timeout=30000)
        fp.wait_for_timeout(1500)
        fp.click('#again')
        fp.wait_for_timeout(700)
        check(fp.evaluate('__dday.S.mode') == 'play', 'newsreel: fly it again goes straight to the run')
        check(not ferr, 'newsreel: no errors ' + ' | '.join(ferr[:3]))
        fp.close()
        fp = b.new_page(viewport={'width': 1280, 'height': 720})
        fp.route('**/video/raid-cut.mp4', lambda r: r.abort())
        fp.route('**/video/smoke.mp4', lambda r: r.abort())
        fp.goto(BASE + '?waves&nocine&film')
        fp.wait_for_function('window.__dday && !document.querySelector("#smoke")', timeout=60000)
        check(fp.locator('#go').is_visible(), 'loading: with that film missing the title comes up anyway')
        fp.wait_for_timeout(1500)
        fp.click('#go')
        fp.wait_for_function('["play", "pause"].includes(__dday.S.mode)', timeout=15000)
        check(True, 'newsreel: with the film missing the run starts anyway')
        fp.close()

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
        cp.wait_for_function('window.__dday && window.__warmDone', timeout=180000)
        cp.click('#two')
        cp.wait_for_function('window.__pads')
        cp.wait_for_timeout(500)
        cp.screenshot(path=str(OUT / '17-room-empty.png'))
        check(cp.locator('#coopGo').is_disabled(), 'two gunners: no start until a phone has joined')
        check(cp.evaluate('__dday.camera.position.length() > 25 && __dday.camera.children.every(c => c.userData.keepVisible || !c.visible)'), 'two gunners: the room is over the flyaround, with no guns in the picture')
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
        try: cp.wait_for_function('__dday.coop.gunners.map(g => g.id).join() === "top,ball"', timeout=6000)
        except Exception: pass
        check(cp.evaluate('__dday.coop.gunners.map(g => g.id).join()') == 'top,ball', 'two gunners: phone 2 drops into the ball turret')
        cp.screenshot(path=str(OUT / '17-split-ball.png'))
        cp.evaluate('__pads.get(1).buttons[3].pressed = false; __pads.get(0).buttons[3].pressed = true')
        cp.wait_for_timeout(500)
        check(cp.evaluate('__dday.coop.gunners.map(g => g.id).join()') == 'top,ball', 'two gunners: the ball takes one gunner at a time')
        cp.evaluate('__pads.get(0).buttons[3].pressed = false; __pads.get(1).buttons[3].pressed = true')
        cp.wait_for_timeout(500)
        cp.evaluate('__pads.get(1).buttons[3].pressed = false')
        check(cp.evaluate('__dday.coop.gunners.map(g => g.id).join()') == 'top,tail', 'two gunners: and back up to the tail')
        cp.evaluate('__dday.coop.gunners[1].gun.locked = true')
        cp.wait_for_timeout(500)
        check('JAMMED' in cp.inner_text('#coopHud'), 'two gunners: a jammed gun says so on that gunner\'s plate')
        cp.evaluate('__pads.get(1).buttons[0].pressed = true')
        cp.wait_for_timeout(500)
        for x, y in [(0, 1), (1, 0), (0, 1)]:
            cp.evaluate('a => { const p = __pads.get(1); p.axes[0] = a[0]; p.axes[1] = a[1]; }', [x, y])
            cp.wait_for_timeout(300)
            cp.evaluate('__pads.get(1).axes[0] = 0; __pads.get(1).axes[1] = 0')
            cp.wait_for_timeout(350)
        cp.screenshot(path=str(OUT / '17-split-jam.png'))
        cp.evaluate('__pads.get(1).buttons[0].pressed = false')
        cp.wait_for_function('!__dday.coop.gunners[1].gun.locked', timeout=5000)
        check(True, 'two gunners: FIRE as the clutch and the stick as the lever clears it')
        cp.evaluate('''__dday.battle.wave = 99; __dday.battle.enemies.length = 0; __dday.battle.enemies.push({id: 901, kind: 'bf109', hp: 12, p: [0, 120, 900], v: [0, 0, 0.001], state: 'run', passes: 1, aim: [0, 120, 900], t: 0, firing: false, ph: 0});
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
        cp.click('#again')
        cp.wait_for_timeout(1500)
        cp.evaluate(TRACK_OURS)
        cp.evaluate('window.__on = 4; window.__shoot = true; __dday.battle.wave = 99; __dday.battle.t = 40; __dday.battle.squad.plan.length = 0')
        cp.wait_for_function('__dday.S.mode === "traitor"', timeout=90000)
        cp.evaluate('window.__shoot = false; __pads.get(0).buttons[0].pressed = false')
        cp.wait_for_timeout(3600)
        cp.screenshot(path=str(OUT / '19f-two-gunners-own.png'))
        check(cp.locator('#traitor').is_visible(), 'two gunners: sustained fire into our own side ends it with the traitor card')
        check(not cerr, 'two gunners: no errors ' + ' | '.join(cerr[:3]))
        cp.close()

        # the instruments, the position plates and the interphone must not lie on each other, whatever the window
        for w, h in [(1280, 1024), (1920, 1080), (1024, 640)]:
            wp = b.new_page(viewport={'width': w, 'height': h})
            wp.goto(URL)
            wp.wait_for_function('window.__dday && window.__warmDone', timeout=180000)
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
            m.wait_for_function('window.__dday && window.__warmDone', timeout=180000)
            m.wait_for_timeout(1500)
            m.screenshot(path=str(OUT / f'06-{name}.png'))
            check(not m.locator('#pcOnly').is_visible(), f'{name}: a phone goes straight in, no PC ONLY card')
            m.wait_for_timeout(1500)
            m.screenshot(path=str(OUT / f'06-{name}-title.png'))
            m.tap('#go')
            m.wait_for_timeout(1500)
            check(m.evaluate('__dday.S.mode') == 'play', f'{name}: a phone reaches the guns')
            a0 = m.evaluate('__dday.S.want[__dday.S.station].az')
            cdp = ctx.new_cdp_session(m)
            x, y = size[0] * 0.5, size[1] * 0.45
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
            for i in range(1, 9):
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x + i * 12, 'y': y}]})
                m.wait_for_timeout(60)
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
            check(m.evaluate('__dday.S.want[__dday.S.station].az') > a0 + 0.1, f'{name}: a finger drag swings the guns')
            fb = m.locator('#tFire').bounding_box()
            hs = m.evaluate('[...document.querySelectorAll("#stations button")].map(b => Math.round(b.getBoundingClientRect().height))')
            check(min(hs) >= 44, f'{name}: the gun buttons are big enough for a thumb {hs}')
            n0 = m.evaluate('__dday.S.guns[__dday.S.station].ammo')
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': fb['x'] + fb['width'] / 2, 'y': fb['y'] + fb['height'] / 2}]})
            m.wait_for_timeout(900)
            m.screenshot(path=str(OUT / f'06-{name}-firing.png'))
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
            check(m.evaluate('__dday.S.guns[__dday.S.station].ammo') < n0, f'{name}: holding FIRE fires')
            buzzed = m.evaluate('(() => { const got = []; navigator.vibrate = (ms) => (got.push(ms), true); __dday.hits.hit([0, 0, -100], 0.9); return got; })()')
            check(len(buzzed) == 1 and buzzed[0] > 150, f'{name}: a hard hit on the ship buzzes the phone {buzzed}')
            m.evaluate('__dday.battle.damage = 0; __dday.S.guns[__dday.S.station].locked = true')
            m.wait_for_timeout(1200)
            cb = m.locator('#jam .clutch').bounding_box()
            gb = m.locator('#jam svg').bounding_box()
            check(cb['x'] >= 0 and cb['x'] + cb['width'] <= size[0] and cb['y'] + cb['height'] <= size[1], f'{name}: a jam brings a CLUTCH plate on screen')
            c0 = {'x': cb['x'] + cb['width'] / 2, 'y': cb['y'] + cb['height'] / 2, 'id': 1}
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [c0]})
            m.wait_for_timeout(500)
            m.screenshot(path=str(OUT / f'06-{name}-jam.png'))
            gx, gy = gb['x'] + gb['width'] / 2, gb['y'] + gb['height'] / 2
            for dx, dy in [(0, 1), (1, 0), (0, 1)]:
                f = {'x': gx, 'y': gy, 'id': 2}
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [c0, f]})
                m.wait_for_timeout(80)
                moved = {'x': gx + dx * 34, 'y': gy + dy * 34, 'id': 2}
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [c0, moved]})
                m.wait_for_timeout(120)
                # CDP lifts the points a touchEnd names: the thumb on the gate, not the one on the clutch
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': [moved]})
                m.wait_for_timeout(450)
            step = m.evaluate('__dday.S.guns[__dday.S.station].jam?.step')
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
            m.wait_for_timeout(900)
            check(step == 3 and not m.evaluate('__dday.S.guns[__dday.S.station].locked'), f'{name}: and two fingers clear it ({step})')
            m.tap('#tPause')
            m.wait_for_timeout(400)
            check(m.evaluate('__dday.S.mode') == 'pause', f'{name}: PAUSE pauses')
            ctx.close()
    b.close()

server.shutdown()
print('frames in', OUT)
sys.exit(1 if bad else 0)
