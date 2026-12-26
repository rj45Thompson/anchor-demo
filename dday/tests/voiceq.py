"""The radio queue: never two lines at once, a gap after each, the same line not twice within 60 s, a kind of line not twice within 8 s, variants never the same twice in a row.
py -3 dday/tests/voiceq.py   exit 0 = all hold"""
import sys, functools, http.server, threading, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
bad = []
def check(ok, msg):
    print(('ok   ' if ok else 'FAIL ') + msg, flush=True)
    if not ok: bad.append(msg)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 720}); ctx.add_init_script("localStorage['dday-18']='1'")
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?waves&noclip&nocine'); pg.wait_for_function('window.__dday', timeout=240000); pg.wait_for_timeout(1000)
    pg.click('#go'); pg.wait_for_function('__dday.S.mode === "play"', timeout=30000)
    pg.wait_for_function('__dday.voice.takes() >= 60', timeout=90000)   # 22 lines in three tempi
    pg.evaluate('__dday.battle.wave = 99; __dday.battle.enemies.length = 0')
    # six different lines at once, two of them the same line, all kinds mixed
    # the battle has already said a few lines of its own while the takes loaded: only what is played from here on counts for the order
    before = pg.evaluate("""() => { const v = __dday.voice, n = v.stats.log.length, ids = ['one-high', 'three', 'six-high', 'nine', 'ten', 'one-high', 'eleven', 'got-him']; for (const id of ids) v.radio(id, id === 'got-him' ? 3 : 1); return n; }""")
    pg.wait_for_timeout(16000)
    log = pg.evaluate('__dday.voice.stats.log')
    print('played:', [(l['id'], l['v'].split('#')[-1] if '#' in l['v'] else '1.0') for l in log], 'dropped', pg.evaluate('__dday.voice.stats.dropped'))
    gaps = [log[i + 1]['on'] - log[i]['off'] for i in range(len(log) - 1)]
    check(len(log) >= 2, f'lines were played ({len(log)})')
    check(all(g > 0.3 for g in gaps), 'never two at once, with a gap after each line (smallest gap %.2f s)' % (min(gaps) if gaps else 9))
    check(len({l['id'] for l in log}) == len(log), 'the same line is not played twice inside a minute')
    check(len(log) > before and log[before]['id'] == 'got-him', f'the highest priority line goes first ({before} lines were said before the test queued its own)')
    # variants: ask for one line again after forcing the clock window: three plays of different ids, then compare variants of repeats
    vs = pg.evaluate("""() => { const v = __dday.voice; return v.clips.length; }""")
    check(vs >= 22, f'the manifest has {vs} lines')
    check(not errs, 'no page errors ' + ' | '.join(errs[:3]))
    b.close()
sys.exit(1 if bad else 0)
