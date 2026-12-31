# A robot plays a level of the free game from start to exit with real keys (pc) or real touches (phone).
#   py games/quakemods/tests/level.py <picture-folder> [pc|phone] [god] [lq_e0m6] [careful] [bare] [60s]
# careful (pc): on Easy, sidesteps while it shoots, backs off, and goes for health when it is hurt: to judge how hard a level is without god mode. bare: without the kit that levels 4 to 8 start with. 60s: stop after 60 seconds.
import functools, http.server, json, pathlib, socketserver, sys, threading, time
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[3]; W = pathlib.Path(sys.argv[1]); W.mkdir(parents=True, exist_ok=True); KIND = sys.argv[2] if len(sys.argv) > 2 else 'pc'; GOD = 'god' in sys.argv; CARE = 'careful' in sys.argv; SECS = next((int(a[:-1]) for a in sys.argv if a[-1] == 's' and a[:-1].isdigit()), 600 if CARE else 300); LEVEL = next((a for a in sys.argv if a.startswith('lq_')), 'lq_e0m1')
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer): daemon_threads = True
srv = S(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
# the way through lq_e0m1: the silver key downstairs, the key door, the switch, the way out
ROUTES = {'lq_e0m1': [('key', [160, -672, -248], 24, 'k'), ('switch', [-264, 848, 200], 20, 'b:exit_door'), ('exit', [-1400, 704, 220], 40, 'x')],
          # out of the pit with the closing walls: its far end sinks, two hops up to the plate there, and down where the plate opens the floor
          'lq_e0m4': [('pit', [1048, -736, 441], 40, 'n'), ('plate', [904, -736, 535], 20, 'j:door_trap1'), ('down', [1184, -736, 216], 60, 'n'), ('key', [0, 848, 56], 24, 'k')],
          # silver key in the west, gold key in the east, both locks, the second silver key, its door, the way out
          'lq_e0m6': [('silver', [-1664, -768, 232], 24, 'k'), ('gold', [1728, -316, 380], 24, 'k'), ('lock1', [-112, -256, 88], 20, 'u'), ('lock2', [112, -256, 88], 20, 'u'),
                      ('silver2', [0, 1504, 72], 24, 'k'), ('lock3', [880, 896, 24], 24, 'u'), ('exit', [-1784, -2560, -540], 40, 'x')]}
KEYS = lambda s: bin(int(s['items']) & (131072 | 262144)).count('1')
ROUTE = ROUTES[LEVEL]
with sync_playwright() as p:
    br = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu']); touch = KIND == 'phone'
    c = br.new_context(viewport={'width': 844, 'height': 390} if touch else {'width': 1280, 'height': 720}, has_touch=touch, is_mobile=touch); pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
    if 'bare' in sys.argv: pg.route('**/free/free.js', lambda r: r.fulfill(body=(ROOT / 'games/quakemods/free/free.js').read_text(encoding='utf-8').replace('kit(Host.client.spawn_parms); slowWalls();', ''), content_type='text/javascript'))
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/games/quakemods/'); pg.wait_for_function("window.__quakemods&&!document.querySelector('#start').disabled", timeout=30000)
    if LEVEL != 'lq_e0m1': pg.select_option('#map', LEVEL)
    (pg.tap if touch else pg.click)('#start'); pg.wait_for_function('window.__quake.state().connected&&CL.cls.signon===4', timeout=40000); pg.wait_for_timeout(500)
    pg.add_script_tag(path=str(pathlib.Path(__file__).with_name('robot.js')))
    if CARE: pg.evaluate(f"Cmd.text+='skill 0\\nmap {LEVEL}\\n'"); pg.wait_for_timeout(3000); pg.wait_for_function('CL.cls.signon===4'); pg.evaluate('__bot.careful=true')
    if GOD: pg.evaluate("Cmd.text+='god\\ngive s 100\\n'")
    down = set(); cd = c.new_cdp_session(pg) if touch else None; spot = {}
    if touch:
        for k, sel in (('w', '#dpad .u'), ('jump', '#pad [data-name=JUMP]'), ('fire', '#pad [data-name=FIRE]')):
            b = pg.locator(sel).bounding_box(); spot[k] = {'x': b['x'] + b['width'] / 2, 'y': b['y'] + b['height'] / 2, 'id': 1 + len(spot)}
    KEY = {'w': 'w', 'jump': 'Space', 'fire': 'Control', 'l': 'a', 'r': 'd', 'b': 's'}
    def hold(want):
        global down
        now = {k for k in want if want[k]}
        if now == down: return
        if touch:
            if down - now: cd.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})   # the browser's tool lifts all fingers at once: put the others back
            if now: cd.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [spot[j] for j in now]})
        else:
            for k in down - now: pg.keyboard.up(KEY[k])
            for k in now - down: pg.keyboard.down(KEY[k])
        down = now
    t0 = time.time(); shot = 0; done = None; deaths = 0
    for name, at, near, how in ROUTE:
        pg.evaluate(f'__bot.go({json.dumps(name)},{json.dumps(at)},{near},{json.dumps(how[0] == "j")})'); last = 0; had = KEYS(pg.evaluate('__bot.info()')); print('way:', pg.evaluate(f'(()=>{{const f=__bot.find({json.dumps(at)},{near});return f.path?f.path.filter((x,i)=>i%25==0).map(x=>x.p.map(Math.round)+(x.how?" lift":"")).join(" > "):JSON.stringify(f)}})()'), flush=True)
        while time.time() - t0 < SECS:
            s = pg.evaluate('({want:{...__bot.want},...__bot.info(),inter:CL.state.intermission})'); hold(s['want'])
            if s['hp'] <= 0: deaths += 1; break
            if time.time() - last > 4: last = time.time(); print(round(last - t0), name, s['at'], 'hp', s['hp'], 'kills', s['kills'], '/', s['total'], s['foe'] or '', flush=True)
            if s['foe'] and shot < 40 and time.time() - t0 > shot * 6: pg.screenshot(path=str(W / f'{KIND}-{shot:02d}.jpg'), type='jpeg'); shot += 1
            if how == 'k' and KEYS(s) > had or how == 'u' and KEYS(s) < had: break
            if how == 'n' and sum((a - b) ** 2 for a, b in zip(s['at'], at)) < 90 ** 2: break
            if how[0] in 'bj' and pg.evaluate("n=>__bot.live().some(e=>__bot.str(e,PR.entvars.targetname)===n&&[0,1,2].some(i=>e.v_float[PR.entvars.velocity+i]!==0||Math.abs(e.v_float[PR.entvars.origin+i])>5))", how[2:]): break
            if s['inter'] or s['level'] != LEVEL: done = 1; break
            pg.wait_for_timeout(30)
        print('==', name, round(time.time() - t0), 's', pg.evaluate('__bot.log.slice(-4)'), flush=True); pg.screenshot(path=str(W / f'{KIND}-{name}.png'))
        if deaths: break
    hold({}); pg.wait_for_timeout(1500); pg.screenshot(path=str(W / f'{KIND}-end.png'))
    if done:
        for _ in range(12):   # the score page: fire goes on
            if pg.evaluate("__bot.info().level") != LEVEL and not pg.evaluate('CL.state.intermission'): break
            hold({'fire': True}); pg.wait_for_timeout(300); hold({}); pg.wait_for_timeout(1200)
        pg.wait_for_timeout(1500); pg.screenshot(path=str(W / f'{KIND}-next.png'))
    print('RESULT', KIND, LEVEL, 'bare' if 'bare' in sys.argv else 'kit', {'level': pg.evaluate('__bot.info()'), 'title': pg.evaluate('CL.state.levelname'), 'deaths': deaths, 'fights': pg.evaluate('__bot.fights'), 'sound': pg.evaluate('({v:QuakeSound.state().voices,p:QuakeSound.state().peak})'), 'errors': errs[:3], 'secs': round(time.time() - t0)})
    br.close()
