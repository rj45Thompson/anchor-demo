# Plays Suds & Thunder in headless Chrome: walks Spin Street and beats a pigeon, on PC (keys) and on two phone shapes (touch pad).
#   py -3 brawler/tests/play.py <folder for screenshots> [pc,land,port]
import http.server, functools, math, os, socket, sys, threading, time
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
bad = []
def check(ok, what):
    print(('ok   ' if ok else 'FAIL ') + what, flush=True)
    if not ok: bad.append(what)

STATE = '''() => { const g = __suds.g, p = g.players[0];
  const e = g.fighters.filter(f => f.team === 1 && f.state !== 'ko').sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
  return {mode: __suds.mode, x: p.x, z: p.z, hp: p.hp, face: p.face, kills: p.kills, money: g.money, area: g.area,
          e: e ? {x: e.x, z: e.z, state: e.state, hp: e.hp} : null}; }'''

class Keys:
    def __init__(self, page): self.page, self.down = page, set()
    def move(self, x, z):
        want = set()
        if x > 0.3: want.add('KeyD')
        if x < -0.3: want.add('KeyA')
        if z > 0.3: want.add('KeyS')
        if z < -0.3: want.add('KeyW')
        for k in self.down - want: self.page.keyboard.up(k)
        for k in want - self.down: self.page.keyboard.down(k)
        self.down = want
    def punch(self):
        self.page.keyboard.down('KeyJ'); self.page.wait_for_timeout(70); self.page.keyboard.up('KeyJ')
    def click(self, sel): self.page.click(sel)

class Touch:
    def __init__(self, page):
        self.page = page; self.cdp = page.context.new_cdp_session(page); self.stick = None
    def _send(self, kind, pts): self.cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': pts})
    def move(self, x, z):
        if abs(x) < 0.3 and abs(z) < 0.3:
            if self.stick: self._send('touchEnd', []); self.stick = None
            return
        b = self.page.locator('#stick').bounding_box()
        cx, cy = b['x'] + b['width'] / 2, b['y'] + b['height'] / 2
        if not self.stick:
            self._send('touchStart', [{'x': cx, 'y': cy, 'id': 1}])
        self.stick = {'x': cx + x * 48, 'y': cy + z * 48, 'id': 1}
        self._send('touchMove', [self.stick])
    def punch(self):
        self.move(0, 0)
        b = self.page.locator('[data-pad=punch]').bounding_box()
        self._send('touchStart', [{'x': b['x'] + b['width'] / 2, 'y': b['y'] + b['height'] / 2, 'id': 2}])
        self.page.wait_for_timeout(90); self._send('touchEnd', [])
    def click(self, sel): self.page.tap(sel)

def play(name, page):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.goto(URL)
    page.wait_for_function('window.__suds && !document.body.classList.contains("booting")', timeout=30000)
    page.wait_for_timeout(900)
    page.screenshot(path=f'{OUT}/{name}-1-title.png')
    pad = Keys(page) if name == 'pc' else Touch(page)
    pad.click('#start'); pad.click('#mstory'); pad.click('#p1')
    page.wait_for_selector('[data-pick]', timeout=15000)
    page.screenshot(path=f'{OUT}/{name}-1b-select.png')
    if name == 'pc':   # picked with a gamepad: right once, back left once, then the first button
        page.evaluate('''() => { window.__pad = {axes: [0, 0, 0, 0], buttons: Array.from({length: 17}, () => ({pressed: false}))}; navigator.getGamepads = () => [window.__pad]; }''')
        for step in ('__pad.axes[0] = 1', '__pad.axes[0] = 0', '__pad.axes[0] = -1', '__pad.axes[0] = 0', '__pad.buttons[0].pressed = true'):
            page.evaluate('() => { ' + step + ' }'); page.wait_for_timeout(250)
        page.evaluate('() => { __pad.buttons[0].pressed = false; }')
        page.wait_for_timeout(500)
    else: pad.click('[data-pick=mags]')
    page.wait_for_timeout(600)
    check(page.is_visible('#story') and 'wren' in page.inner_text('#story').lower(), f'{name}: a new game opens with the story' + (' (the gamepad picked the fighter)' if name == 'pc' else ''))
    page.screenshot(path=f'{OUT}/{name}-1c-story.png')
    page.keyboard.press('Enter') if name == 'pc' else page.tap('#story'); page.wait_for_timeout(300)
    check('2 / 4' in page.inner_text('#story'), f'{name}: a tap goes on to the next panel')
    page.evaluate("() => document.querySelector('#skip').click()"); page.wait_for_timeout(500)
    check(page.evaluate(STATE)['mode'] == 'play', f'{name}: New game starts the game')
    check('docks' in page.inner_text('#trail').lower(), f'{name}: walking onto Spin Street says where the trail goes')
    x0 = page.evaluate(STATE)['x']
    pad.move(1, 0); page.wait_for_timeout(900)
    page.screenshot(path=f'{OUT}/{name}-2-walk.png')
    pad.move(0, 0)
    check(page.evaluate(STATE)['x'] > x0 + 1.5, f'{name}: the player walks down the street')
    t0, shot_fight, shot_quip = time.time(), False, False
    while time.time() - t0 < 75:
        s = page.evaluate(STATE)
        if s['kills'] > 0: break
        if s['mode'] != 'play': break
        e = s['e']
        if not e: pad.move(0.6 if s['x'] < 26 else 0, 0); page.wait_for_timeout(200); continue   # wait on this street, the next one is a harder gang
        dx, dz = e['x'] - s['x'], e['z'] - s['z']
        if abs(dx) < 1.15 and abs(dz) < 0.5 and (dx > 0) == (s['face'] > 0):
            pad.move(0, 0); pad.punch()
            if not shot_fight:
                page.wait_for_timeout(40); page.screenshot(path=f'{OUT}/{name}-3-fight.png'); shot_fight = True
            page.wait_for_timeout(230)
        else:
            tx = dx - math.copysign(0.85, dx) if abs(dx) > 1.0 else math.copysign(0.4, dx)
            pad.move(max(-1, min(1, tx * 2)), max(-1, min(1, dz * 2.5)))
            page.wait_for_timeout(110)
    pad.move(0, 0)
    s = page.evaluate(STATE)
    check(s['kills'] > 0, f'{name}: a pigeon is beaten')
    page.wait_for_timeout(350)
    page.screenshot(path=f'{OUT}/{name}-4-beaten.png')
    pad.click('#pauseBtn'); page.wait_for_timeout(400)
    check(page.evaluate(STATE)['mode'] == 'pause', f'{name}: the pause button pauses')
    page.screenshot(path=f'{OUT}/{name}-5-pause.png')
    pad.click('#back'); page.wait_for_timeout(300)
    check(page.evaluate(STATE)['mode'] == 'play', f'{name}: and Back to it resumes')
    check(not errors, f'{name}: no errors on the page: {errors[:3]}')

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True,
                          args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
    for name in WHICH:
        ctx = b.new_context(**SHAPES[name])
        play(name, ctx.new_page())
        ctx.close()
    b.close()
srv.shutdown()
print('\nall passed' if not bad else f'\n{len(bad)} FAILED')
sys.exit(1 if bad else 0)
