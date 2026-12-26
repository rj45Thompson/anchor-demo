"""The whole guard ship raid played by a steady gunner, a picture every 20 s, the slow frames, and the last screen.   py -3 dday/tests/guardraid.py <folder> [upright|side|pc|two]   two: two gunners side by side;    (one form a turn)"""
import functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]; OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True); FILM = 'film' in sys.argv; FORMS = (sys.argv[2] if len(sys.argv) > 2 else 'upright,side').split(',')
class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT))); threading.Thread(target=server.serve_forever, daemon=True).start()
# a gunner: turns to the nearest fighter no faster than a thumb, leads him, fires in bursts. window.__idle keeps his hands off
GUNNER = '''() => { const d = __dday, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)); let last = performance.now(), who = null, seen = 0; window.__fps = []; let f0 = last; const f = (n) => { __fps.push(n - f0); if (n - f0 > 40 && d.battle.guard.t > -1 && !(performance.now() < window.__shot)) (window.__slow ||= []).push((d.battle.phase === 'run' ? d.battle.guard.stage : d.S.mode + ' ' + d.battle.phase + ' ' + d.battle.phaseT.toFixed(1)) + ' ' + d.battle.guard.t.toFixed(1) + ' s: ' + Math.round(n - f0) + ' ms'); f0 = n; requestAnimationFrame(f); }; requestAnimationFrame(f);
 setInterval(() => { const b = d.battle, now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; if (window.__idle || b.guard.stage !== 'fight') return d.fire(false);
  const e = b.enemies.filter((x) => x.state === 'run' && !x.leave).map((x) => [x, Math.hypot(...x.p) + 260 * Math.abs(wrap(Math.atan2(x.p[0], -x.p[2]) - d.S.aim[d.S.station].az)) - (x.id === who ? 150 : 0)]).sort((x, y) => x[1] - y[1])[0]?.[0]; if (!e) return d.fire(false); if (e.id !== who) { who = e.id; seen = 0; } seen += dt; if (seen < .8) return d.fire(false);
  const l = Math.hypot(...e.p), q = e.p.map((c, i) => c + e.v[i] * l / 880), piv = {top: [0, 2.25, -4.6], ball: [0, -3.45, 1.6], tail: [0, .6, 14.5]}[d.S.station], w = q.map((c, i) => c - piv[i]), az = Math.atan2(w[0], -w[2]), el = Math.atan2(w[1], Math.hypot(w[0], w[2])), a = d.S.aim[d.S.station], m = .75 * dt, wob = .045 * Math.sin(now / 370) + .02 * Math.sin(now / 143);
  d.aimAt(a.az + Math.max(-m, Math.min(m, wrap(az + wob - a.az))), a.el + Math.max(-m, Math.min(m, el - a.el))); d.fire(now % 2000 < 900 && Math.hypot(wrap(az - a.az), el - a.el) < .06); }, 16); }'''
SHOTS = [('1-call', 'g.stage === "call" && g.t > 1'), ('2-white', 'g.stage === "drop" && g.t > 1.1'), ('3-opens', 'g.stage === "drop" && g.t > 2.25'), ('4-beside', 'g.stage === "fight" && g.t > .7'), ('5-fight', 'g.stage === "fight" && g.t > 4'), ('6-later', 'g.stage !== "fight" || g.t > 8'), ('7-saved', 'g.stage === "end" && g.t > .8'), ('8-climb', 'g.stage === "climb" && g.t > 1.6')]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
    for form in FORMS:
        W, H = {'upright': (390, 844), 'side': (844, 390), 'pc': (1280, 720), 'two': (1280, 720)}[form]; touch = form in ('upright', 'side')
        c = b.new_context(**({'record_video_dir': str(OUT), 'record_video_size': {'width': W, 'height': H}} if FILM else {}), viewport={'width': W, 'height': H}, has_touch=touch, is_mobile=touch, device_scale_factor=2 if touch else 1); c.add_init_script("localStorage['dday-18'] = '1'"); g = c.new_page(); errs = []; g.on('pageerror', lambda e: errs.append(str(e)[:200])); g.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' else None)
        g.goto(f'http://127.0.0.1:{server.server_address[1]}/dday/?noclip&fixedres', wait_until='commit'); g.wait_for_function('window.__dday && window.__warmDone', timeout=120000)
        g.evaluate(GUNNER); g.click('#go') if not touch else g.tap('#go')
        def shot(n): g.evaluate('window.__shot = 1e12'); g.screenshot(path=str(OUT / f'{form}-{n}.png')); g.evaluate('window.__shot = performance.now() + 400')   # a picture stops the page: such frames are not the game's
        if form == 'two':
            g.wait_for_timeout(800); g.evaluate('(() => { const d = __dday; d.S.mode = "title"; d.coop.start(); d.start(); })()'); g.wait_for_function('__dday.battle.guard.stage === "calm"', timeout=60000); g.evaluate('__dday.battle.guard.n = 2')
            for name, when in [('1', 'g.stage === "fight" && g.t > 1.2'), ('2', 'g.stage === "fight" && g.t > 8')]: g.wait_for_function('(() => { const g = __dday.battle.guard; return ' + when + '; })()', timeout=60000, polling=30); shot(name)
            print('two gunners on', g.evaluate('__dday.coop.gunners.map((q) => q.id).join()'), '| names on screen', g.evaluate('[...document.querySelectorAll(".gtag")].filter((x) => !x.hidden).length'), '| errors', errs or 'none', flush=True); c.close(); continue
        if 'open' in sys.argv:   # how it begins: a picture every 2 s for 16 s, and every 0.3 s of the fall out of the cloud
            t0 = g.evaluate('performance.now()'); k = 0; last = -9; seen = 0
            while k <= 8 or seen < 12:
                t = (g.evaluate('performance.now()') - t0) / 1000; st, gt = g.evaluate('(() => { const g = __dday.battle.guard; return [g.stage, g.t]; })()')
                if k <= 8 and t >= 2 * k: shot(f'open-{2 * k:02}s'); print(form, f'{2 * k} s: {st} {gt:.1f}', flush=True); k += 1
                elif st in ('drop', 'fight') and seen < 12 and gt - last > .28 or st == 'fight' and last > gt: shot(f'drop-{seen:02}-{st}-{gt:.1f}'); seen += 1; last = gt
                g.wait_for_timeout(15)
            c.close(); continue
        t0 = g.evaluate('performance.now()'); n = 0; log = []
        while g.evaluate('__dday.S.mode') != 'results' and n < 20:
            while g.evaluate('performance.now()') < t0 + 20000 * (n + 1):   # and one as each attack opens: who is being shot at?
                if g.evaluate('(() => { const g = __dday.battle.guard; return g && g.stage === "fight" && g.t > .6 && g.n >= (window.__seen ?? 0) ? (window.__seen = g.n + 1) : 0; })()'): shot(f'attack{g.evaluate("window.__seen")}')
                g.wait_for_timeout(120)
            n += 1; shot(f'{n * 20:03}s')
            log.append(g.evaluate('(() => { const b = __dday.battle, g = b.guard; return [g.n + 1, g.stage, b.squad.ships.filter((s) => s.state !== "falling" && s.state !== "gone").length + " up", b.kills + " shot down", "ours " + Math.round(b.damage), "help " + g.ease].join(" "); })()')); print(form, n * 20, 's:', log[-1], flush=True)
        g.wait_for_timeout(1200); shot('end')
        print(form, g.inner_text('#results').encode('ascii', 'replace').decode().replace('\n', ' | '), '| fits', g.evaluate('(() => { const r = document.querySelector("#results"); return r.scrollHeight <= r.clientHeight + 1 && r.scrollWidth <= r.clientWidth; })()'))
        print(form, g.evaluate('(() => { const a = __fps.slice().sort((x, y) => x - y); return a.length + " frames, middle " + a[a.length >> 1].toFixed(1) + " ms, slowest of a hundred " + a[Math.floor(a.length * .99)].toFixed(0) + " ms, over 40 ms: " + ((window.__slow || []).join("; ") || "none"); })()'), '| errors', errs or 'none', flush=True); c.close()
    b.close()
