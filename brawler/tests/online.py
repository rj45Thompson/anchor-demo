# Two browser pages play Suds & Thunder together: one hosts, one joins with the code, walks, punches and buys.
# By default they talk over a BroadcastChannel (no internet needed); add "relay" to use the real public relays.
#   py -3 brawler/tests/online.py <folder for screenshots> [relay]
import http.server, functools, os, socket, sys, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True)
RELAY = 'relay' in sys.argv[2:]
class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as s:
    s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]
if PORT == 8799: raise SystemExit('got port 8799, run again')
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{PORT}/brawler/' + ('' if RELAY else '?net=local')
bad = []
def check(ok, what):
    print(('ok   ' if ok else 'FAIL ') + what, flush=True)
    if not ok: bad.append(what)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True,
                          args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11',
                                '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'])
    c = b.new_context(viewport={'width': 800, 'height': 450})
    host, guest = c.new_page(), c.new_page()
    errors = []
    for pg in (host, guest):
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.goto(URL)
        pg.wait_for_function('window.__suds && !document.body.classList.contains("booting")', timeout=30000)
    host.bring_to_front(); host.click('#start'); host.click('#online'); host.click('#host')
    host.wait_for_selector('#go', timeout=30000)
    code = host.inner_text('#panel h1').strip()
    check(len(code) == 4, f'the host is given a four-letter code ({code})')
    check(host.is_disabled('#go'), 'Start waits until somebody has joined')
    guest.bring_to_front(); guest.click('#start'); guest.click('#online'); guest.fill('#code', code); guest.click('#join')
    host.bring_to_front()
    host.wait_for_function("document.querySelector('#go') && !document.querySelector('#go').disabled", timeout=60000)
    check(True, 'the friend joins with the code')
    host.click('#go')
    if host.locator('[data-pick]').count():
        host.click('[data-pick=mags]'); host.click('[data-pick=dez]')
    host.evaluate('() => { __suds.g.spawnT = 1e9; }')
    guest.bring_to_front()
    guest.wait_for_function("__suds.mode === 'play' && __suds.g.players.length === 2", timeout=20000)
    check(True, 'both are in the street, two players each')
    x0 = host.evaluate('__suds.g.players[1].x')
    guest.keyboard.down('KeyD'); guest.wait_for_timeout(1400); guest.keyboard.up('KeyD')
    x1 = host.evaluate('__suds.g.players[1].x')
    check(x1 > x0 + 1.5, f"the friend's keys walk Dez in the host's game ({x0:.1f} -> {x1:.1f})")
    guest.wait_for_timeout(700)
    gx = guest.evaluate('__suds.g.players[1].x')
    check(abs(gx - x1) < 1.2, f"and Dez is in the same place on the friend's screen ({gx:.1f})")
    host.evaluate('''() => { const g = __suds.g, C = __suds.core, q = g.players[1];
      const t = C.newGame({area: 'yards'}); t.spawnT = 0; t.players[0].x = 30;
      for (let i = 0; i < 600 && !t.fighters.some(f => f.team === 1); i++) C.step(t, 1 / 60, [{}]);
      const f = t.fighters.find(f => f.team === 1);
      Object.assign(f, {id: 5000, x: q.x + 1.05, z: q.z, frozen: true, face: -1}); q.face = 1; q.inv = 0; g.spawnT = 1e9; g.fighters = g.fighters.filter((o) => o.team !== 1); g.fighters.push(f); window.__hp = f.hp; }''')
    guest.wait_for_function('__suds.g.fighters.some(f => f.id === 5000)', timeout=10000)
    check(True, "a pigeon in the host's street appears on the friend's screen")
    guest.keyboard.down('KeyJ'); guest.wait_for_timeout(120); guest.keyboard.up('KeyJ'); guest.wait_for_timeout(900)
    check(host.evaluate('(__suds.g.fighters.find(f => f.id === 5000) || {hp: 0}).hp < __hp'), "the friend's punch hurts it")
    host.wait_for_function("__suds.g.players[1].state !== 'attack'")
    # every blow button, five quick taps each: every one must start in the host's game
    host.evaluate('''() => { const g = __suds.g, q = g.players[1]; g.fighters = g.fighters.filter((o) => o.team !== 1); window.__blows = []; let was = '';
      const look = () => { const now = q.state === 'attack' ? q.move : ''; if (now && !(was === now && q.t >= window.__qt)) window.__blows.push(now + '@' + Math.round(performance.now()) + ' ' + q.t.toFixed(3)); was = now; window.__qt = q.t; q.inv = 0; requestAnimationFrame(look); }; look(); }''')
    for k in ('KeyU', 'KeyI', 'KeyO', 'KeyJ', 'KeyK', 'KeyL'):
        for _ in range(5): guest.keyboard.press(k); guest.wait_for_timeout(1100)
    n = host.evaluate('__blows.length')
    if n != 30: print(host.evaluate('__blows'), flush=True)
    check(n == 30, f"every tap of the friend's six buttons is a blow in the host's game ({n} of 30)")
    guest.screenshot(path=f'{OUT}/online-guest.png')
    host.evaluate('''() => { const g = __suds.g, C = __suds.core; C.enterArea(g, 'market', 14); g.spawnT = 1e9; g.money = 100; g.players[0].x = 30; g.players[1].x = 14; g.players[1].z = 0.6; }''')
    guest.wait_for_selector('#prompt:visible', timeout=10000)
    guest.click('#prompt'); guest.click('[data-item=noodles]')
    host.wait_for_function('__suds.g.money === 88 && __suds.g.players[1].stats.kick === 12', timeout=10000)
    check(True, 'the friend buys noodles for Dez out of the shared quarters')
    host.bring_to_front()
    host.screenshot(path=f'{OUT}/online-host.png')
    guest.close(run_before_unload=True)
    if not RELAY:
        host.evaluate('0')
    check(not errors, f'no errors on either page: {errors[:3]}')
    b.close()
srv.shutdown()
print('\nall passed' if not bad else f'\n{len(bad)} FAILED')
sys.exit(1 if bad else 0)
