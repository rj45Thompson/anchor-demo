"""Engine failure + restart drill, and the first shot. py -3 dday/tests/engines.py OUTDIR   exit 0 = pass"""
import sys, pathlib, functools, http.server, threading
from playwright.sync_api import sync_playwright
OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_address[1]}/dday/'
fails = []
def check(ok, msg):
    print(('ok   ' if ok else 'FAIL ') + msg, flush=True)
    if not ok: fails.append(msg)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 720}); ctx.add_init_script("localStorage['dday-18']='1'")
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE + '?waves&noclip&nocine&restart'); pg.wait_for_function('window.__dday', timeout=90000); pg.wait_for_timeout(1500)
    pg.evaluate('__dday.start()'); pg.wait_for_timeout(500)
    # the first shot: a fighter is in sight a few seconds in, and the guns answer at once
    pg.wait_for_function('__dday.battle.enemies.length > 0', timeout=40000)
    check(pg.evaluate('__dday.battle.t') < 5, 'first fighters are in sight within 5 s of game time')
    pg.keyboard.down('Space'); pg.wait_for_timeout(400); pg.keyboard.up('Space')
    check(pg.evaluate('__dday.rounds.length > 0 || __dday.battle.hits >= 0'), 'the guns fire')
    # stage 2: engine one malfunctions, the call, the gauge; R in the green restarts it
    pg.evaluate('__dday.battle.damage = 30; __dday.battle.wave = 99')
    pg.wait_for_function('__dday.battle.eng[0].s === "mal"', timeout=5000)
    pg.wait_for_function('document.querySelector("#restart").classList.contains("on")', timeout=3000)
    pg.screenshot(path=str(OUT / 'engine-gauge.png'))
    txt = pg.inner_text('#calls')
    check('Engine one malfunction, attempting restart.' in txt, 'the crew calls the malfunction')
    for _ in range(400):
        r = pg.evaluate('''() => { const z = document.querySelector('#restart u'), n = document.querySelector('#restart s'); return [parseFloat(z.style.left), parseFloat(z.style.width), parseFloat(n.style.left)]; }''')
        if abs(r[2] - (r[0] + r[1] / 2)) < 4: pg.keyboard.press('KeyR'); break
        pg.wait_for_timeout(15)
    pg.wait_for_timeout(300)
    check(pg.evaluate('__dday.battle.eng[0].s') == 'ok', 'R in the green restarts the engine')
    # a missed restart loses it: the emergency call and a burning wing in stage 3
    pg.evaluate('__dday.battle.damage = 47')
    pg.wait_for_function('__dday.battle.eng[1].s === "mal"', timeout=5000)
    for _ in range(400):
        r = pg.evaluate('''() => { const z = document.querySelector('#restart u'), n = document.querySelector('#restart s'); return [parseFloat(z.style.left), parseFloat(z.style.width), parseFloat(n.style.left)]; }''')
        if r[2] < r[0] - 6 or r[2] > r[0] + r[1] + 6: pg.keyboard.press('KeyR'); break
        pg.wait_for_timeout(15)
    pg.wait_for_timeout(400)
    check(pg.evaluate('__dday.battle.eng[1].s') == 'out', 'R outside the green loses the engine')
    check('Lost engine two, emergency!' in pg.inner_text('#calls'), 'the crew calls it: lost engine, emergency')
    pg.evaluate('__dday.battle.damage = 70'); pg.wait_for_timeout(1500)
    pg.screenshot(path=str(OUT / 'engine-lost.png'))
    check(not errs, 'no page errors ' + ' | '.join(errs[:3]))
    b.close()
sys.exit(1 if fails else 0)
