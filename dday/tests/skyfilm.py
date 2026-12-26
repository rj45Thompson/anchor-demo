"""The full sky against the old one, played by a gunner who follows the nearest fighter and fires: share of the time a fighter is over 40 px wide in view, frames a second, pictures and film.
py -3 dday/tests/skyfilm.py OUTDIR [seconds] [phone|pc] [arms, e.g. nosky&darksky,full] [pairs: the order swaps each time, the median of the differences counts]   (one device: old and new sky in turn, twice, so a busy computer shows;  needs the graphics card alone)"""
import sys, functools, http.server, threading, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]; OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True); SEC = int(sys.argv[2]) if len(sys.argv) > 2 else 50; ARMS = tuple(sys.argv[4].split(',')) if len(sys.argv) > 4 else ('nosky', 'full'); PAIRS = int(sys.argv[5]) if len(sys.argv) > 5 else 0; got = []; ONLY = sys.argv[3] if len(sys.argv) > 3 else ''
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
PLAYER = """(sec) => new Promise((done) => { const d = __dday, V = d.camera.position.constructor, small = innerHeight < 500 || innerWidth < 500; let n = 0, big = 0, all = 0, last = performance.now(), most = 0; const t0 = last, ft = [], P = {...d.prof}; let ps = P.step, pr = P.render, ids = 0, kl = 0, was = 'none'; const why = {}, all_ = {}, cpu = {slow: [0, 0, 0], fine: [0, 0, 0]}; let az = 0, el = 0.3;
  const f = (now) => { const dt = Math.min(0.1, (now - last) / 1000); ft.push(now - last); { const slow = now - last > 25, w = cpu[slow ? 'slow' : 'fine']; w[0]++; w[1] += d.prof.step - ps; w[2] += d.prof.render - pr; if (slow) why[was] = (why[was] || 0) + 1; ps = d.prof.step; pr = d.prof.render; }
    { const top = Math.max(0, ...d.battle.enemies.map(e => e.id)), k = d.battle.kills; was = k > kl ? 'kill' : top > ids ? 'new fighter' : d.battle.enemies.some(e => e.state === 'down') ? 'one falling' : d.S.firing ? 'firing' : 'none'; all_[was] = (all_[was] || 0) + 1; ids = Math.max(ids, top); kl = k; } last = now; const c = d.camera, H = innerHeight / (2 * Math.tan(c.fov * Math.PI / 360)); d.battle.damage = Math.min(d.battle.damage, 40);
    const live = d.battle.enemies.filter(e => e.state !== 'down').sort((a, b) => Math.hypot(...a.p) - Math.hypot(...b.p)); most = Math.max(most, live.length); all += dt;
    if (live.some(e => { const q = new V(...e.p), l = q.length(); q.project(c); const w = 10.5 * Math.min(7, Math.max(1, l * (small ? .046 : .015) / 10.5) * (small ? 1.25 : 1)) / l * H; return q.z < 1 && Math.abs(q.x) < 1 && Math.abs(q.y) < 1 && w > 40; })) big += dt;
    const e = live[0]; if (e) { const l = Math.hypot(...e.p), lead = l / 880 * .7, p = e.p.map((x, i) => x + e.v[i] * lead), ta = Math.atan2(p[0], -p[2]) + .02 * Math.sin(now / 370), te = Math.asin(p[1] / Math.hypot(...p)) + .015 * Math.sin(now / 290);
      const da = Math.atan2(Math.sin(ta - az), Math.cos(ta - az)); az += Math.max(-1.3 * dt, Math.min(1.3 * dt, da)); el += Math.max(-dt, Math.min(dt, te - el)); d.aimAt(az, el); d.fire(l < 600 && Math.abs(da) < .12 && now % 2600 < 1500); } else d.fire(false);
    if (now - t0 < sec * 1000) requestAnimationFrame(f); else { d.fire(false); ft.sort((a, b) => a - b); done({share: Math.round(big / all * 100), fps: Math.round(ft.length / (now - t0) * 1000), slow: Math.round(ft[Math.floor(ft.length * .95)]), kills: d.battle.kills, most, slowWhy: why, frames: all_, cpuMs: Object.fromEntries(Object.entries(cpu).map(([k, [n, a, b]]) => [k, [n, +(a / (n || 1)).toFixed(1), +(b / (n || 1)).toFixed(1)]]))}); } }; requestAnimationFrame(f); })"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
    for tag, W, H, touch in (('phone', 915, 412, True), ('pc', 1280, 720, False)):
        if ONLY and tag != ONLY: continue
        for sky in [a for i in range(PAIRS) for a in (ARMS if i % 2 == 0 else ARMS[::-1])] if PAIRS else ARMS * 2 if ONLY else ('nosky', 'full') + (() if touch else ('full&noguncam',)):
            c = b.new_context(viewport={'width': W, 'height': H}, has_touch=touch, is_mobile=touch); c.add_init_script("localStorage['dday-18'] = '1'"); g = c.new_page(); errs = []; g.on('pageerror', lambda e: (errs.append(str(e)), print('PAGE ERROR', e, flush=True)))
            g.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?waves&noclip&nocine&fixedres&{sky}'); g.wait_for_function('window.__dday && window.__warmDone', timeout=240000); g.wait_for_timeout(800)
            'noguncam' in sky and g.evaluate('__dday.guncam.render = () => {}'); g.click('#go'); g.wait_for_function('__dday.S.mode === "play"', timeout=30000); g.keyboard.press('Digit2'); g.wait_for_timeout(15000 if sky else 0)
            r = g.evaluate(PLAYER, SEC); print(tag, sky, r, errs[:2], flush=True); got.append((sky, r['fps']))
            if PAIRS and len(got) > 2: c.close(); continue   # pictures once
            g.evaluate(f'void ({PLAYER})(14)')
            for i in range(6): g.wait_for_timeout(1900); g.screenshot(path=str(OUT / f'{tag}-{sky.replace(chr(38), chr(45))}-{i}.png'))
            c.close()
    b.close()
if PAIRS:
    import statistics
    d = [dict(got[i:i + 2]) for i in range(0, len(got), 2)]; loss = [x[ARMS[0]] - x[ARMS[1]] for x in d]
    print('loss per pair', loss, 'median', statistics.median(loss), '|', ARMS[1], 'median', statistics.median(x[ARMS[1]] for x in d), '|', ARMS[0], 'median', statistics.median(x[ARMS[0]] for x in d))
