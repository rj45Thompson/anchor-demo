"""How much of the screen tracers may cover: ours at full fire while three fighters fire at us, 16 pictures; the most red one must stay under 3 %.  play.py runs share() too.
py -3 dday/tests/tracershare.py OUT [OTHER_TREE]   OTHER_TREE: also a before (other tree) / after (this tree) pair of the same rounds in the air   (needs a turn)"""
import functools, http.server, io, json, pathlib, sys, threading
FORMS = {'upright': (390, 844), 'side': (844, 390)}
SETUP = '''(() => { const d = __dday, b = d.battle; b.wave = 99; b.t = 8; b.squad.plan.length = 0; let k = 0; window.__sweep = setInterval(() => { k += .03; b.damage = 0; b.lull = 0; if (b.t > 14) b.t = 8;
  const a = [.35 + .3 * Math.sin(k * 2.1), .14 + .05 * Math.sin(k * 3)]; d.aimAt(...a); Object.assign(d.S.guns[d.S.station], {heat: 0, locked: false, ammo: 1000}); d.fire(true);
  if (window.__foes) for (let i = 0; i < 3; i++) { let e = b.enemies.find((x) => x.id === 9000 + i); if (!e) { e = {id: 9000 + i, kind: 'bf109', hp: 999, hp0: 999, state: 'run', passes: 9, aim: [0, 0, 0], t: 0, firing: false, ph: i, v: [0, 0, 1], p: [0, 0, 0]}; b.enemies.push(e); } if (Math.hypot(...e.p) < 260 || e.p[2] > -200) { e.p = [(i - 1) * 60, 60, -620]; e.v = [0, -10, 120]; } } }, 30); })()'''
HIDE = '#pause, #calls, #goal, #chatter, #hurt, #skip, #officer, .bandit, .arrow { display: none !important; }'


def red(png):
    from PIL import Image
    im = Image.open(io.BytesIO(png)).convert('RGB'); im = im.resize((422, 195) if im.width > im.height else (195, 422)); px = im.tobytes()
    return 100 * sum(r > 165 and r - g > 55 and abs(g - b) < 50 for r, g, b in zip(px[::3], px[1::3], px[2::3])) / (len(px) // 3)


def share(browser, base, out, form='side', name=''):
    w, h = FORMS[form]; c = browser.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, device_scale_factor=2); c.add_init_script("localStorage['dday-18'] = '1'"); g = c.new_page()
    g.goto(base + '?waves&noclip&nocine&fixedres&nosky', wait_until='commit'); g.wait_for_function('window.__dday && window.__warmDone', timeout=240000); g.evaluate('__dday.start()'); g.wait_for_timeout(1500); g.add_style_tag(content=HIDE)
    g.evaluate('window.__foes = true'); g.evaluate(SETUP); g.wait_for_timeout(1500); most, alive = -1, 0
    for i in range(16):
        s = g.screenshot(); r = red(s); alive = max(alive, g.evaluate('__dday.rounds.live.filter((b) => b.tracer).length'))
        if r > most: most = r; (pathlib.Path(out) / f'tracers-{form}{name}.png').write_bytes(s)
        g.wait_for_timeout(70)
    hot = g.evaluate('__dday.battle.enemies.some((e) => e.firing)'); c.close(); return most, alive, hot


if __name__ == '__main__':
    from playwright.sync_api import sync_playwright
    ROOT = pathlib.Path(__file__).resolve().parents[2]; OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
    class Quiet(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
        def log_message(self, *a): pass
    def serve(d): s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(d))); threading.Thread(target=s.serve_forever, daemon=True).start(); return f'http://127.0.0.1:{s.server_address[1]}/dday/'
    here, other = serve(ROOT), serve(sys.argv[2]) if len(sys.argv) > 2 else None; bad = 0
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
        for form, (w, h) in FORMS.items():
            m, n, hot = share(b, here, OUT, form); bad += m > 3; print('ok  ' if m <= 3 else 'FAIL', f'{form}: tracers cover at most {m:.2f} % of the screen (limit 3), {n} of ours in the air, fighters firing: {hot}', flush=True)
            if not other: continue
            state = None
            for name, url in (('after', here), ('before', other)):   # the rounds of a real burst from this tree, then the very same ones in the other
                c = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, device_scale_factor=2); c.add_init_script("localStorage['dday-18'] = '1'"); g = c.new_page(); g.goto(url + '?noclip&nocine&fixedres&nosky&waves', wait_until='commit')
                g.wait_for_function('window.__dday && window.__warmDone', timeout=240000); g.evaluate('__dday.start()'); g.wait_for_timeout(1500); g.add_style_tag(content=HIDE); g.evaluate(SETUP); g.wait_for_timeout(2600)
                if state is None: g.wait_for_function('__dday.rounds.live.filter((b) => b.tracer && b.age * 880 > 60 && b.age * 880 < b.burn - 60).length >= 3', timeout=20000, polling=10)
                if state is None: state = g.evaluate('(() => { const d = __dday; clearInterval(__sweep); d.S.mode = "pause"; return {aim: {...d.S.aim[d.S.station]}, t: d.battle.t, live: d.rounds.live.map((b) => ({p: [b.p.x, b.p.y, b.p.z], d: [b.d.x, b.d.y, b.d.z], v: [b.v.x, b.v.y, b.v.z], life: b.life, age: b.age, tracer: b.tracer, owner: b.owner, burn: b.burn}))}; })()')
                g.evaluate('(s) => { const d = __dday, V = d.camera.position.constructor, L = d.rounds.live, k = d.S.station; clearInterval(__sweep); d.S.mode = "pause"; d.battle.t = s.t; Object.assign(d.S.aim[k], s.aim); Object.assign(d.S.want[k], s.aim); L.length = 0; for (const b of s.live) L.push({...b, p: new V(...b.p), prev: new V(...b.p), d: new V(...b.d), v: new V(...b.v)}); }', state); g.wait_for_timeout(400)
                g.screenshot(path=str(OUT / f'{form}-{name}.png')); print(form, name, len(state['live']), 'rounds,', sum(x['tracer'] for x in state['live']), 'tracers', flush=True); c.close()
        b.close()
    sys.exit(1 if bad else 0)
