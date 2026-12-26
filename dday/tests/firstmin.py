"""First minute on a phone (915x412 landscape, touch): frames of the title and the run when the intercom caption and the orders both show; text sizes;
and a repeat visit (age answer + films seen are remembered) must reach the first shot fast.
py -3 dday/tests/firstmin.py OUTDIR [before|after]   exit 0 = pass"""
import sys, pathlib, functools, http.server, threading, time
from playwright.sync_api import sync_playwright
OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
TAG = sys.argv[2] if len(sys.argv) > 2 else 'after'
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_address[1]}/dday/'
fails = []
def check(ok, msg):
    print(('ok   ' if ok else 'FAIL ') + msg); 
    if not ok: fails.append(msg)
errs = []
def launch(p): return p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
with sync_playwright() as p:
    b = launch(p)
    # ---- A: a phone in play with the caption and the orders both up
    ctx = b.new_context(viewport={'width': 915, 'height': 412}, has_touch=True, is_mobile=True, device_scale_factor=2); ctx.add_init_script("localStorage['dday-18']='1'")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE + '?waves&noclip&nocine'); pg.wait_for_function('window.__dday', timeout=90000); pg.wait_for_timeout(800)
    pg.screenshot(path=str(OUT / f'{TAG}-phone-title.png'))
    pg.evaluate('__dday.start()'); pg.wait_for_timeout(600)
    for _ in range(60):
        if pg.evaluate('document.querySelector("#chatter").classList.contains("on") && !document.querySelector("#goal").hidden'): break
        pg.wait_for_timeout(250)
    pg.screenshot(path=str(OUT / f'{TAG}-phone-play.png'))
    small = pg.evaluate('''() => { const out = []; for (const sel of ['#goal', '#chatter span', '#chatter b', '#calls p', '#stName', '#stations button', '#tPause']) { const e = document.querySelector(sel); if (!e) continue; const r = e.getBoundingClientRect(); if (r.width && r.height && getComputedStyle(e).visibility !== 'hidden') out.push([sel, parseFloat(getComputedStyle(e).fontSize)]); } return out; }''')
    print('font sizes', small)
    check(all(s >= 12 for _, s in small), 'every panel on the phone is 12 px or more')
    hit = pg.evaluate('''() => { const r = (s) => { const e = document.querySelector(s); if (!e || e.hidden) return null; const q = e.getBoundingClientRect(); const cs = getComputedStyle(e); return (!q.width || cs.visibility === 'hidden' || +cs.opacity === 0) ? null : q; };
      const a = r('#goal'), c = r('#chatter'); if (!a || !c) return false; return !(a.right < c.left || c.right < a.left || a.bottom < c.top || c.bottom < a.top); }''')
    check(not hit, 'the orders and the intercom caption do not overlap')
    area = pg.evaluate('''() => { let t = 0; for (const s of ['#goal', '#chatter', '#calls']) { const e = document.querySelector(s); if (!e || e.hidden) continue; const q = e.getBoundingClientRect(); if (+getComputedStyle(e).opacity > 0) t += q.width * q.height; } return t / (innerWidth * innerHeight); }''')
    print('text panels cover', round(area * 100, 1), '% of the screen')
    check(area < 0.12, 'the text panels cover under 12% of the screen')
    ctx.close(); b.close(); b = launch(p)
    # ---- B: a repeat visit on a PC: age and films remembered; click START, how long to a live gun
    ctx = b.new_context(viewport={'width': 1280, 'height': 720}); ctx.add_init_script("localStorage['dday-18']='1'")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE + '?waves&film'); pg.wait_for_function('window.__dday', timeout=90000)   # first visit with films: marks them seen
    pg.wait_for_function('document.body.dataset.mode === "title"', timeout=30000)
    pg.click('#go'); pg.wait_for_function('__dday.S.mode === "clip"', timeout=5000); pg.wait_for_timeout(700); pg.keyboard.press('Space')
    pg.wait_for_function('__dday.S.mode === "play" || __dday.S.mode === "cine"', timeout=5000)
    pg.wait_for_timeout(2500); pg.keyboard.press('Space')   # skip the intro film (first visit)
    pg.wait_for_timeout(500)
    ctx.storage_state(path=str(OUT / 'state.json')); ctx.close()
    ctx = b.new_context(viewport={'width': 1280, 'height': 720}, storage_state=str(OUT / 'state.json'))
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    t0 = time.time(); pg.goto(BASE); pg.wait_for_function('window.__dday', timeout=90000)
    pg.wait_for_function('document.body.dataset.mode === "title"', timeout=30000)
    shown = pg.evaluate('!!document.querySelector("#smoke")')
    t1 = time.time(); pg.click('#go')
    now = pg.evaluate('[__dday.S.mode, document.body.classList.contains("seg")]')
    dt = time.time() - t1
    print('right after the click:', now)
    pg.screenshot(path=str(OUT / f'{TAG}-repeat-play.png'))
    print('repeat visit: page to title', round(t1 - t0, 1), 's, START to a live gun', round(dt, 1), 's')
    check(not shown, 'repeat visit: no loading film')
    check(now == ['play', False], 'repeat visit: one tap on START is on a live gun at once (no newsreel, no intro film)')
    check(not errs, 'no page errors ' + ' | '.join(errs[:3]))
    b.close()
sys.exit(1 if fails else 0)
