"""The sky, the clouds, the sea and the city in the real game at fixed moments, the same in every version, so two versions can be laid side by side.
py -3 dday/tests/skystills.py <folder> [side,upright,pc] [title,intro,calm,moon,drop,fight,sea,city,bombs,waves] [root of another copy]   (needs a gpu turn)"""
import base64, functools, http.server, pathlib, sys, threading, time
from playwright.sync_api import sync_playwright
OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
FORMS = (sys.argv[2] if len(sys.argv) > 2 else 'side,upright,pc').split(','); WANT = (sys.argv[3] if len(sys.argv) > 3 else 'title,intro,calm,moon,drop,fight,sea,city,bombs').split(',')
ROOT = pathlib.Path(sys.argv[4]) if len(sys.argv) > 4 else pathlib.Path(__file__).resolve().parents[2]
class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
# the picture as the game drew it when `when` holds; the clock is then held for four frames, so every version is seen at the same second
GRAB = r"""([when, aim]) => new Promise((done, no) => { const d = __dday, C = document.querySelector('#view'), test = new Function('d', 'b', 'g', 'return ' + when), t0 = performance.now(); let hits = 0;
  const f = () => { if (performance.now() - t0 > 70000) return no(new Error('never came: ' + when)); if (aim) d.aimAt(...aim); d.battle.damage = 0; const g = d.battle.guard || {}, m = /g\.stage === "\w+" && g\.t > ([\d.]+)/.exec(when), n = /b\.phaseT > ([\d.]+)/.exec(when);
    if (hits || test(d, d.battle, g)) { if (hits++ > 3) return done(C.toDataURL('image/png')); if (m) g.t = +m[1]; if (n) d.battle.phaseT = +n[1]; d.S.t = 100 + (m ? +m[1] : 0); } requestAnimationFrame(f); }; requestAnimationFrame(f); })"""
MOON_AZ = -0.907   # atan2(-0.756, 0.591)
STILL = "(() => { const t = 40; Object.defineProperty(__dday.S, 't', {get: () => t, set() {}, configurable: true}); })()"
FREE = "(() => { const t = __dday.S.t; delete __dday.S.t; __dday.S.t = t; })()"
LAST = """(() => { const b = __dday.battle, s = b.squad.ships; b.guard.n = 5; b.guard.t = 2; })()"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
    for form in FORMS:
        W, H = {'upright': (390, 844), 'side': (844, 390), 'pc': (1280, 720)}[form]; touch = form != 'pc'
        errs = []
        def page(q):
            c = b.new_context(viewport={'width': W, 'height': H}, has_touch=touch, is_mobile=touch, device_scale_factor=2 if touch else 1); c.add_init_script("{ let r = 1944; Math.random = () => (r = (r * 16807) % 2147483647) / 2147483647; } localStorage['dday-18'] = '1'; localStorage['dday-voice'] = '0'"); g = c.new_page()
            g.on('pageerror', lambda e: errs.append(str(e)[:300])); g.on('console', lambda m: errs.append(m.text[:600]) if m.type == 'error' or 'WGSL' in m.text else None)
            g.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?noclip&fixedres&test=1{q}', wait_until='commit')
            for more in range(4):   # the pieces behind the title take a minute on a phone's page, longer on a busy machine: it says how far it is, so slow can be told from stuck
                try: g.wait_for_function('window.__dday && window.__warmDone', timeout=60000); print(form, q, 'all built after ms', g.evaluate('window.__warmAll'), flush=True); return g
                except Exception: print(form, q, 'still building', g.evaluate("({parts: (window.__warmParts || []).length, now: Math.round(performance.now()), hidden: document.hidden, marks: performance.getEntriesByType('mark').slice(-2).map((m) => m.name)})"), errs[-2:], flush=True)
            raise SystemExit('the page never finished building')
        g = page('')
        def take(name, when, aim=None, whole=False):
            if name.split('-')[0] not in WANT: return
            try: u = g.evaluate(GRAB, [when, aim]); (OUT / f'{form}-{name}.png').write_bytes(base64.b64decode(u.split(',')[1]))
            except Exception as e: print(form, name, str(e)[:200], g.evaluate('JSON.stringify([__dday.S.mode, __dday.battle.guard?.stage, __dday.battle.guard?.t, __dday.battle.phase])'), flush=True); return
            if whole: g.screenshot(path=str(OUT / f'{form}-{name}-whole.png'))
        g.evaluate(STILL); g.wait_for_timeout(300); take('title', 'true', whole=True)
        g.evaluate("(() => { delete __dday.S.t; const t = 60; Object.defineProperty(__dday.S, 't', {get: () => t, set() {}, configurable: true}); })()"); g.wait_for_timeout(300); take('title-2', 'true'); g.evaluate(FREE)
        if set(WANT) - {'title', 'waves'}:
            g.tap('#go') if touch else g.click('#go'); t0 = time.time()
            if 'intro' in WANT:
                for i in range(4):
                    g.wait_for_timeout(1500)
                    if g.evaluate('__dday.S.mode') != 'play': g.screenshot(path=str(OUT / f'{form}-intro-{i}.png'))
            take('calm', 'd.S.mode === "play" && g.stage === "calm" && g.t > .3', [0, -.12], True); take('moon', 'g.stage === "calm" && g.t > .5', [MOON_AZ, .16]); take('calm-down', 'g.stage === "calm" && g.t > .7', [.9, -.5])
            for i, t in enumerate((.35, .7, .95, 1.3, 2.2)): take(f'drop-{i}', f'g.stage === "drop" && g.t > {t}', whole=i == 3)
            take('fight', 'g.stage === "fight" && g.t > .7', whole=True); take('sea-moon', 'g.stage === "fight" && g.t > 1.5', [MOON_AZ, -.02]); take('fight-up', 'g.stage === "fight" && g.t > 2', [MOON_AZ, .45]); take('sea-side', 'g.stage === "fight" && g.t > 2.5', [.7, -.1]); g.evaluate("__dday.moveTo('ball')"); take('sea-down', 'g.stage === "fight" && g.t > 4.2', [MOON_AZ, -.5])
            if 'city' in WANT or 'bombs' in WANT:
                g.evaluate("(() => { const b = __dday.battle; b.guard.n = 5; b.guard.stage = 'calm'; b.guard.t = 2; b.enemies.length = 0; })()")
                take('city-fight', 'g.stage === "fight" && g.t > 1', [.5, -.08], True); take('city-moon', 'g.stage === "fight" && g.t > 1.6', [MOON_AZ, -.05]); g.evaluate("__dday.moveTo('ball')"); take('city-down', 'g.stage === "fight" && g.t > 3.5', [.2, -.6])
                take('bombs-1', 'b.phase === "drop" && b.phaseT > 3', None, True); take('bombs-2', 'b.phase === "drop" && b.phaseT > 9.5')
        g.context.close()
        if 'waves' in WANT:   # the real mission's sky: down through the storm, out under the cloud
            g = page('&waves&nocine&nosky'); g.evaluate('__dday.start()'); g.wait_for_timeout(500)
            for t, a in ((20, [0, -.1]), (150, [0, -.1]), (185, [0, 0]), (226, [0, -.1]), (300, [0, -.15])):
                g.evaluate(f'(() => {{ const b = __dday.battle; b.t = {t}; b.enemies.length = 0; }})()'); g.wait_for_timeout(3500); take(f'waves-{t}', 'd.battle.damage = 0, true', a)
            g.context.close()
        print(form, 'done, errors', errs[:4] or 'none', flush=True)
    b.close()
