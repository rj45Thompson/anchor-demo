# Plays the rest of Suds & Thunder in headless Chrome: throwing, jump kick, a shop, each gang leader, two players, game over, the ending.
# Scenes are set up through window.__suds; every action under test is a real key press, click or tap.
#   py -3 brawler/tests/tour.py <folder for screenshots> [pc,land,port]
import http.server, functools, os, socket, sys, threading
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True)
WHICH = (sys.argv[2] if len(sys.argv) > 2 else 'pc,land,port').split(',')

class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as s:
    s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]
if PORT == 8799: raise SystemExit('got port 8799, run again')
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{PORT}/brawler/'
SHAPES = {
    'pc':   dict(viewport={'width': 1280, 'height': 720}),
    'land': dict(viewport={'width': 915, 'height': 412}, is_mobile=True, has_touch=True),
    'port': dict(viewport={'width': 412, 'height': 915}, is_mobile=True, has_touch=True),
}
LANDMARK = {'yards': 29, 'market': 51, 'ledger': 36, 'tower': 31}
bad = []
def check(ok, what):
    print(('ok   ' if ok else 'FAIL ') + what, flush=True)
    if not ok: bad.append(what)

def tour(name, page):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.goto(URL)
    page.wait_for_function('window.__suds && !document.body.classList.contains("booting")', timeout=30000)
    pc = name == 'pc'
    cdp = None if pc else page.context.new_cdp_session(page)
    KEY = {'punch': 'KeyJ', 'kick': 'KeyK', 'jump': 'Space', 'grab': 'KeyI', 'block': 'KeyL', 'special': 'KeyU'}
    def act(what, wait=500):
        if pc:
            page.keyboard.down(KEY[what]); page.wait_for_timeout(80); page.keyboard.up(KEY[what])
        else:
            b = page.locator(f'[data-pad={what}]').bounding_box()
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': b['x'] + b['width'] / 2, 'y': b['y'] + b['height'] / 2, 'id': 5}]})
            page.wait_for_timeout(100)
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        page.wait_for_timeout(wait)
    def click(sel):
        (page.click if pc else page.tap)(sel); page.wait_for_timeout(400)
    def js(code): return page.evaluate('() => { const g = __suds.g, C = __suds.core, p = g.players[0]; ' + code + ' }')
    def shot(label): page.screenshot(path=f'{OUT}/{name}-{label}.png')
    def scene(area='spin', x=20):
        js(f'''C.enterArea(g, '{area}', {x}); g.spawnT = 1e9; g.spawned = 0; g.objects = []; p.inv = 0; p.face = 1; p.hold = null; p.hp = C.maxHp(p);''')
        page.wait_for_timeout(250)
    def dummy(dx=1.0, kind='baker'):
        js(f'''const t = C.newGame({{area: 'yards'}}); t.spawnT = 0; t.players[0].x = 30;
          for (let i = 0; i < 400 && !t.fighters.some(f => f.team === 1); i++) C.step(t, 1 / 60, [{{}}]);
          const f = t.fighters.find(f => f.team === 1);
          Object.assign(f, {{id: g.nextId++, kind: '{kind}', x: p.x + {dx}, z: p.z, y: 0, vx: 0, vz: 0, vy: 0, hp: C.KINDS['{kind}'].hp, state: 'idle', t: 0, face: -1, frozen: true, hold: null}});
          g.fighters.push(f);''')
        page.wait_for_timeout(150)
    ehp = lambda: js('const e = g.fighters.find(f => f.team === 1); return e ? e.hp : -1;')
    full = lambda: js("return C.KINDS.baker.hp;")

    click('#start'); click('#mstory'); click('#p1'); click('[data-pick=kai]'); page.wait_for_timeout(300); page.evaluate("() => document.querySelector('#skip')?.click()"); page.wait_for_timeout(300)
    check(page.inner_text('#bars b').strip().upper() == 'KAI', f'{name}: the health bar names the fighter you picked')
    # slice 2: moves and objects
    scene(); dummy(1.0); act('grab', 350)
    check(js('return p.held != null;'), f'{name}: grab catches the baker in front')
    js('p.holdT = 999;')   # a slow screenshot must not let the hold time out
    shot('10-holding')
    act('punch', 800)
    check(ehp() < full(), f'{name}: punch throws the held baker down')
    scene(); dummy(5.0); js('''g.objects.push({id: 9001, kind: 'can', x: p.x + 0.3, z: p.z, hp: 6});''')
    act('grab', 500)
    check(js("return p.hold && p.hold.kind === 'can';"), f'{name}: grab lifts the trash can')
    shot('11-can-up')
    act('punch', 1400)
    check(ehp() < full(), f'{name}: the thrown can hits the baker')
    scene(); dummy(1.8); js("p.hold = {kind: 'pipe', hp: 8};"); page.wait_for_timeout(200)
    shot('12-pipe')
    act('punch', 800)
    check(ehp() < full(), f'{name}: the pipe swing hits')
    scene(); dummy(1.7); act('jump', 120); act('kick', 1100)
    check(ehp() < full(), f'{name}: the jump kick hits')
    # slice 3: a shop
    scene('market', 14); js('g.money = 100; p.z = 0.6; p.hp = 50;'); page.wait_for_timeout(500)
    check(page.is_visible('#prompt'), f'{name}: standing at Lucky Noodle shows its door')
    shot('13-door')
    click('#prompt')
    check(js('return __suds.mode;') == 'shop', f'{name}: the door opens the shop')
    shot('14-shop')
    click('[data-item=noodles]')
    check(js('return g.money === 88 && p.stats.kick === 12 && p.hp === 90;'), f'{name}: chili noodles cost 12, heal 40, raise kick')
    click('#back')
    scene('market', 40); js('g.money = 100; p.z = 0.6;'); page.wait_for_timeout(500)
    click('#prompt'); click('[data-item=spin]')
    check(js("return p.special === 'spin' && g.money === 60;"), f'{name}: the book teaches Spin Cycle')
    click('#back')
    scene(); dummy(1.2); act('special', 450)
    shot('15-spin')
    page.wait_for_timeout(700)
    check(ehp() < full(), f'{name}: the special move hits')
    # slices 4 and 5: every area, its gang and its leader
    for area, boss in [('yards', 'bigcoo'), ('market', 'crumb'), ('ledger', 'auditor'), ('tower', 'starch')]:
        js(f'''C.enterArea(g, '{area}', 24); g.spawned = C.AREAS['{area}'].total; g.spawnT = 0; p.inv = 999; p.hp = C.maxHp(p);''')
        page.wait_for_timeout(2300)
        check(js(f"return g.fighters.some(f => f.kind === '{boss}');") and page.is_visible('#boss'), f'{name}: {boss} comes out in {area} with a health bar')
        shot(f'16-{area}-{boss}')
        check(any(w in page.inner_text('#trail') for w in ('van', 'cold room', 'list', 'sister')), f'{name}: {boss} steps out with a line about Wren')
        js(f'''g.players[0].x = {LANDMARK[area]}; g.players[0].inv = 999;'''); page.wait_for_timeout(1400); shot(f'16b-{area}-landmark')
        js(f'''const b = g.fighters.find(f => f.kind === '{boss}'); b.state = 'idle'; b.inv = 0; C.damage(g, b, 1e6, 1, 5, true, p); window.__ev = g.events.slice();''')
        check(js(f"return g.beaten.includes('{boss}');"), f'{name}: {boss} goes down')
        page.wait_for_timeout(400)
    click('#pauseBtn')
    check('scarf' in page.inner_text('#panel') and 'bus pass' in page.inner_text('#panel'), f'{name}: the pause menu keeps the clues found')
    click('#back')
    # rest, save, continue
    scene('spin', 8); js('p.z = 0.6; p.inv = 999; p.hp = 30; g.money = 321;'); page.wait_for_timeout(500)
    click('#prompt')
    check(js('return p.hp === C.maxHp(p);') and '321' in page.evaluate("localStorage.getItem('suds.save.v1') || ''"), f"{name}: Nana's heals and saves")
    page.reload(); page.wait_for_function('window.__suds && !document.body.classList.contains("booting")', timeout=30000)
    page.wait_for_timeout(700)
    click('#start'); check(page.is_visible('#cont'), f'{name}: the title offers Continue after a reload')
    click('#cont'); click('#p1')
    check(js('return g.money === 321;'), f'{name}: Continue brings the quarters back')
    # slice 6: two players
    js("navigator.getGamepads = () => [{buttons: [], axes: [0, 0]}]")   # on a phone, player 2 is only offered with a controller
    click('#pauseBtn'); click('#join')
    check(js('return g.players.length === 2;'), f'{name}: player 2 joins from the pause menu')
    scene(); js('g.players[1].x = p.x + 7; g.players[1].z = 3;'); page.wait_for_timeout(900)
    if pc:
        x2 = js('return g.players[1].x;')
        page.keyboard.down('ArrowRight'); page.wait_for_timeout(700); page.keyboard.up('ArrowRight')
        check(js(f'return g.players[1].x > {x2} + 1 && Math.abs(p.x - 20) < 0.5;'), f'{name}: the arrows walk player 2 and not player 1')
    page.wait_for_timeout(500)
    shot('17-two-players')
    # game over
    js("for (const q of g.players) { q.inv = 0; q.state = 'idle'; C.damage(g, q, 1e6, -1, 3, false, null); }")
    page.wait_for_function("__suds.mode === 'over'", timeout=15000)
    page.wait_for_timeout(400); shot('18-over')
    click('#again')
    check(js("return __suds.mode === 'play' && g.area === 'spin' && p.hp === C.maxHp(p);"), f'{name}: Get back up puts you home')
    # the ending
    js('''C.enterArea(g, 'tower', 24); g.beaten = ['bigcoo', 'crumb', 'auditor']; g.spawned = C.AREAS.tower.total; g.spawnT = 0; g.players.forEach(q => q.inv = 999);''')
    page.wait_for_function("__suds.g.fighters.some(f => f.kind === 'starch')", timeout=8000)
    page.evaluate('''() => { const g = __suds.g, b = g.fighters.find(f => f.kind === 'starch'); b.hp = 1; b.frozen = true; b.inv = 0;
      const p = g.players[0]; p.x = b.x - 1; p.z = b.z; p.face = 1; }''')
    for _ in range(12):
        act('punch', 450)
        if js("return g.beaten.includes('starch');"): break
        js("const b = g.fighters.find(f => f.kind === 'starch'); p.x = b.x - 1; p.z = b.z; p.face = 1;")
    check(js('return g.won;'), f'{name}: the last punch on Monsieur Starch wins')
    page.wait_for_function("__suds.mode === 'won'", timeout=15000)
    page.wait_for_timeout(400); shot('19-won')
    check('Wren is home' in page.inner_text('#panel'), f'{name}: the ending brings Wren home')
    check('Kai' in page.inner_text('#panel').split('took it back')[0], f'{name}: the credits name the fighter you picked')
    check(not errors, f'{name}: no errors on the page: {errors[:3]}')

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True,
                          args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
    for name in WHICH:
        ctx = b.new_context(**SHAPES[name])
        tour(name, ctx.new_page())
        ctx.close()
    b.close()
srv.shutdown()
print('\nall passed' if not bad else f'\n{len(bad)} FAILED')
sys.exit(1 if bad else 0)
