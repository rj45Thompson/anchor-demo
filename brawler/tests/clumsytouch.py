# A clumsy newcomer's thumbs on the REAL buttons of a new game on NORMAL, both phone shapes: he must beat the first man at least 8 times of 10; one who stands still must not.
#   py -3 brawler/tests/clumsytouch.py [tries per shape, default 10] [url or root folder] [walk: also try both doors after the three lessons]
import asyncio, http.server, functools, os, socket, sys, threading, random
from playwright.async_api import async_playwright
N = int(sys.argv[1]) if len(sys.argv) > 1 else 10; WHERE = sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] != 'walk' else os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); WALK = 'walk' in sys.argv
BASE = WHERE
if not WHERE.startswith('http'):
    class Q(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
        def log_message(self, *a): pass
        def copyfile(self, a, b):
            try: super().copyfile(a, b)
            except ConnectionError: pass   # a closed page
        def translate_path(self, path):   # a folder with only some of the files: the rest comes from here
            q = WHERE + path.split('?')[0].split('#')[0]; return q if os.path.isfile(q) else super().translate_path(path)
    with socket.socket() as s: s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]
    threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start(); BASE = f'http://127.0.0.1:{PORT}/brawler/'
BRAIN = open(os.path.join(ROOT, 'brawler/tests/clumsy.mjs'), encoding='utf8').read().split("if (typeof process")[0].replace('export function thumb', 'window.__thumb = function thumb')
SETUP = """() => { const B = [...document.querySelectorAll('#pads .pad, #strikes [data-move]')].filter((e) => e.offsetParent !== null && !['pause', 'special'].includes(e.dataset.pad)).map((e) => { const r = e.getBoundingClientRect(); return [e.dataset.move || e.dataset.pad, r.x + r.width / 2, r.y + r.height / 2, r.width]; }).filter((q) => q[3] > 8);
  const s = document.querySelector('#stick').getBoundingClientRect(); window.__m = {strikes: B.map((q) => q[0]).filter((k) => !['grab', 'jump', 'block'].includes(k))}; window.__blows = 0; let was = ''; const p = __suds.g.players[0]; setInterval(() => { const k = p.state + p.move + (p.t < 0.1); if (p.state === 'attack' && k !== was && p.t < 0.1) window.__blows++; was = k; }, 16); return {B, stick: [s.x + s.width / 2, s.y + s.height / 2, s.width], easy: __suds.g.easy}; }"""
STEP = """() => { const g = __suds.g, p = g.players[0], f = g.fighters.find((o) => o.team === 1); return {t: g.t, hp: p.hp, st: p.state, x: p.x, foe: f ? f.hp / (f.max || __suds.core.KINDS[f.kind].hp) : null, kind: f?.kind, dead: f?.state === 'ko', o: __thumb(window.__m, {x: p.x, z: p.z, f: f && {x: f.x, z: f.z}}, g.t, Math.random), blows: window.__blows}; }"""
async def fight(b, W, H, still):
    ctx = await b.new_context(viewport={'width': W, 'height': H}, is_mobile=True, has_touch=True); page = await ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    await page.goto(BASE + '?autostart=story&intro=0'); await page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); await page.evaluate('(s) => { (0, eval)(s); return 1; }', BRAIN); L = await page.evaluate(SETUP); cdp = await ctx.new_cdp_session(page)
    at = {n: (x, y, w) for n, x, y, w in L['B']}; down = {}; until = 0; taps = missed = 0; sx, sy, sw = L['stick']; t0 = None; r = None; wall = asyncio.get_event_loop().time(); frames0 = await page.evaluate('() => __suds.g.t')
    async def send(want):
        gone = [i for i in down if i not in want]; new = [i for i in want if i not in down]; pts = lambda d: [{'x': x, 'y': y, 'id': i} for i, (x, y) in d.items()]
        if gone: await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': pts({i: down[i] for i in gone})})   # the lifted ones are listed
        for i in gone: del down[i]
        for i in new: down[i] = (sx, sy) if i == 1 else want[i]; await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': pts(down)})
        if 1 in want and down.get(1) != want[1]: down[1] = want[1]; await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': pts(down)})
    btn = None
    while asyncio.get_event_loop().time() - wall < 100:
        s = await page.evaluate(STEP); T = s['t']; 
        if s['st'] == 'ko': r = 'beaten'; break
        if s['dead']: r = 'wins'; break
        if T - frames0 > 90: r = 'nobody'; break
        if not still:
            o = s['o']; want = {}
            if o['stick']: want[1] = (sx + o['stick'][0] * sw * .42, sy + o['stick'][1] * sw * .42)
            if o['button'] and T >= until:
                taps += 1; x, y, w = at.get(o['button'], (W * .8, H * .8, 60)); 
                if o['miss']: missed += 1; x += w * .75 * random.choice((-1, 1)); y += w * .75 * random.choice((-1, 1)); x = min(W - 3, max(3, x)); y = min(H - 3, max(3, y))
                btn = (x + random.uniform(-.25, .25) * w * (not o['miss']), y + random.uniform(-.25, .25) * w * (not o['miss'])); until = T + o['hold']
            if T < until and btn: want[2] = btn
            await send(want)
        await asyncio.sleep(.05)
    out = f"{r} after {s['t'] - frames0:.0f} s, health {s['hp']:.0f}, his {100 * (s['foe'] or 0):.0f} %, taps {taps} ({missed} beside), blows started {s['blows']}, game speed {(s['t'] - frames0) / (asyncio.get_event_loop().time() - wall):.2f}, easy {L['easy']}, errors {errs[:1]}"
    await ctx.close(); return r, out
async def main():
    bad = 0
    async with async_playwright() as pw:
        b = await pw.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu', '--mute-audio'])
        for shape, (W, H) in {'upright': (390, 844), 'side': (844, 390)}.items():
            res = []
            for k in range(0, N, 3): res += await asyncio.gather(*[fight(b, W, H, False) for _ in range(min(3, N - k))])
            for q in res: print('    ', shape, q[1], flush=True)
            won = sum(q[0] == 'wins' for q in res); st = await fight(b, W, H, True); ok = won >= .8 * N and st[0] == 'beaten'; bad += not ok
            print(('ok   ' if ok else 'FAIL ') + f'{shape}: a clumsy newcomer beats the first man {won} of {N} times; standing still: {st[1]}', flush=True)
        await b.close()
    sys.stdout.flush(); os._exit(1 if bad else 0)
asyncio.run(main())
