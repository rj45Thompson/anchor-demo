"""The guard ship's first attack, played by a steady gunner: a picture at each moment, a film of it, and the frame rate.   py -3 dday/tests/guardstills.py <folder> [upright,side,pc] [moments: all]   film: a video of each instead   (needs a turn)"""
import functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]; OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True); FILM = 'film' in sys.argv; FORMS = (sys.argv[2] if len(sys.argv) > 2 else 'upright,side').split(',')
class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT))); threading.Thread(target=server.serve_forever, daemon=True).start()
# a gunner: turns to the nearest fighter no faster than a thumb, leads him, fires in bursts. window.__idle keeps his hands off
GUNNER = '''() => { const d = __dday, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)); let last = performance.now(), who = null, seen = 0; window.__fps = []; let f0 = last; const f = (n) => { __fps.push(n - f0); if (n - f0 > 40 && d.battle.guard.t > -1) (window.__slow ||= []).push(d.battle.guard.stage + ' ' + d.battle.guard.t.toFixed(1) + ' s: ' + Math.round(n - f0) + ' ms'); f0 = n; requestAnimationFrame(f); }; requestAnimationFrame(f);
 setInterval(() => { const b = d.battle, now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; if (window.__idle || b.guard.stage !== 'fight') return d.fire(false);
  const e = b.enemies.filter((x) => x.state === 'run' && !x.leave).map((x) => [x, Math.hypot(...x.p) + 260 * Math.abs(wrap(Math.atan2(x.p[0], -x.p[2]) - d.S.aim[d.S.station].az)) - (x.id === who ? 150 : 0)]).sort((x, y) => x[1] - y[1])[0]?.[0]; if (!e) return d.fire(false); if (e.id !== who) { who = e.id; seen = 0; } seen += dt; if (seen < .8) return d.fire(false);
  const l = Math.hypot(...e.p), q = e.p.map((c, i) => c + e.v[i] * l / 880), piv = {top: [0, 2.25, -4.6], ball: [0, -3.45, 1.6], tail: [0, .6, 14.5]}[d.S.station], w = q.map((c, i) => c - piv[i]), az = Math.atan2(w[0], -w[2]), el = Math.atan2(w[1], Math.hypot(w[0], w[2])), a = d.S.aim[d.S.station], m = .75 * dt, wob = .045 * Math.sin(now / 370) + .02 * Math.sin(now / 143);
  d.aimAt(a.az + Math.max(-m, Math.min(m, wrap(az + wob - a.az))), a.el + Math.max(-m, Math.min(m, el - a.el))); d.fire(now % 2000 < 900 && Math.hypot(wrap(az - a.az), el - a.el) < .06); }, 16); }'''
SHOTS = [('1-call', 'g.stage === "call" && g.t > 1'), ('2-white', 'g.stage === "drop" && g.t > 1.1'), ('3-opens', 'g.stage === "drop" && g.t > 2.25'), ('4-beside', 'g.stage === "fight" && g.t > .7'), ('5-fight', 'g.stage === "fight" && g.t > 4'), ('6-later', 'g.stage !== "fight" || g.t > 8'), ('7-saved', 'g.stage === "end" && g.t > .8'), ('8-climb', 'g.stage === "climb" && g.t > 1.6')]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
    for form in FORMS:
        W, H = {'upright': (390, 844), 'side': (844, 390), 'pc': (1280, 720)}[form]; touch = form != 'pc'
        c = b.new_context(**({'record_video_dir': str(OUT), 'record_video_size': {'width': W, 'height': H}} if FILM else {}), viewport={'width': W, 'height': H}, has_touch=touch, is_mobile=touch, device_scale_factor=2 if touch else 1); c.add_init_script("localStorage['dday-18'] = '1'"); g = c.new_page(); errs = []; g.on('pageerror', lambda e: errs.append(str(e)[:200])); g.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' else None)
        g.goto(f'http://127.0.0.1:{server.server_address[1]}/dday/?noclip&nocine&fixedres', wait_until='commit'); g.wait_for_function('window.__dday && window.__warmDone', timeout=120000)
        g.evaluate(GUNNER); g.click('#go') if not touch else g.tap('#go')
        if 'fps' in sys.argv:
            g.evaluate('window.__fps.length = 0; window.__slow = []'); g.wait_for_function('__dday.battle.guard.n > 1', timeout=150000)
            print(form, 'two attacks, no pictures taken:', g.evaluate('(() => { const a = __fps.slice().sort((x, y) => x - y); return a.length + " frames, middle " + a[a.length >> 1].toFixed(1) + " ms, slowest of a hundred " + a[Math.floor(a.length * .99)].toFixed(0) + " ms, over 40 ms: " + (__slow.join("; ") || "none"); })()'), 'errors', errs or 'none', flush=True); c.close(); continue
        if FILM:
            t0 = g.evaluate('performance.now()'); g.wait_for_function('__dday.battle.guard.n > 0', timeout=90000); g.wait_for_timeout(300); print(form, 'the attack took', round((g.evaluate('performance.now()') - t0) / 1000, 1), 's; START was pressed that long before the end | home', g.evaluate('__dday.battle.squad.ships.map(s => Math.round(s.hp)).join()'), 'errors', errs or 'none', flush=True); v = g.video; c.close(); v.save_as(str(OUT / (form + '.webm'))); continue
        for name, when in SHOTS:
            try: g.wait_for_function('(() => { const g = __dday.battle.guard; return ' + when + '; })()', timeout=60000, polling=30)
            except Exception: print(form, name, 'never came', g.evaluate('JSON.stringify([__dday.battle.guard.stage, __dday.battle.guard.t, __dday.S.mode])')); continue
            g.screenshot(path=str(OUT / f'{form}-{name}.png'))
        print(form, 'home', g.evaluate('__dday.battle.squad.ships.map(s => s.name + " " + Math.round(s.hp) + " " + s.state).join(", ")'), '| kills', g.evaluate('__dday.battle.kills'), '| station', g.evaluate('__dday.S.station'), '| middle frame', g.evaluate('(() => { const a = __fps.slice().sort((x, y) => x - y); return a[a.length >> 1].toFixed(1) + " ms, slowest of a hundred " + a[Math.floor(a.length * .99)].toFixed(0); })()'), '| errors', errs or 'none', flush=True); c.close()
    b.close()
