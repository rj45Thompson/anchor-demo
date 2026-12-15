"""py dragrace/hud_check.py [--shots DIR] [--only 844,desk] [--gear paddles|clutch]
The drag race's screen, measured in a real browser (needs playwright and its Chromium; the three.js CDN, so the network).
Each size and gearbox: the strip is opened, the house driver runs it (window.HOC.dragBot), and while the car runs
  - the middle of the screen (x 20-80 %, y 18-68 %) has no HUD on it
    (the rival's speech bubble aside: it is part of the race, up 2.6 s at a time)
  - neither car is under the HUD
  - on a phone every control is on the screen, big enough for a thumb (44 px) and clear of the other controls
One ok/FAIL line a check, exit 1 on any FAIL."""
import argparse, functools, http.server, os, socketserver, sys, threading, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SIZES = {'844': (844, 390, True), '740': (740, 360, True), '932': (932, 430, True), 'desk': (1280, 720, False), 'wide': (1920, 1080, False)}
ARGS = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']
CENTRE = (0.20, 0.18, 0.80, 0.68)   # AUTHORED: where the road and the cars are; the HUD keeps out of it
CENTRE_MAX, CAR_MAX, THUMB = 0.01, 0.12, 56   # THUMB: the least a phone control is, each way (the owner: "super small and hard to move"; dragrace/touch.js)   # CAR_MAX is of the car's screen box, whose corners are road, not car

# the HUD while the car runs: every box a player sees over the picture
HUD = ['#dtree', '#dpanel', '#dleds', '#dtrac', '#dtrac b', '#dcluster svg', '#hud-speed', '#dgate', '#dpedal', '#dgasm', '#dslider',
       '#dgas', '#dtouch button[data-d]', '#dtyre', '#dsay', '#dkeys', '#dgrade', '#auto', '#dhow', '#dlive', '#dftue', '#dstart',
       '#dpedalk', '#dgasmk', '#dfin', '#autonote', '#dprize', '#brave', '.pill', 'header h1', '#quality', '#renderer', '#dhelp', '#dgear', '#dnos', '#ggarage', '#dgfx']
CONTROLS = ['#dslider', '#dgate', '#dgas', '#dtouch button[data-d="up"]', '#dtouch button[data-d="down"]', '#auto', '#dhow', '#dgear', '#dnos']

MEASURE = """([hud, centre, controls]) => {
  const W = innerWidth, H = innerHeight;
  const rect = (e) => { let a = 1; for (let p = e; p && p !== document.documentElement; p = p.parentElement) { const c = getComputedStyle(p);
      if (c.display === 'none' || c.visibility === 'hidden') return null; a *= +c.opacity; }
    const b = e.getBoundingClientRect(); return a > 0.05 && b.width > 1 && b.height > 1 ? { l: b.left, t: b.top, r: b.right, b: b.bottom } : null; };
  const boxes = []; for (const s of hud) for (const e of document.querySelectorAll(s)) { const r = rect(e); if (r) boxes.push({ ...r, s }); }
  const covered = (x, y, skip) => boxes.some((r) => r.s !== skip && x >= r.l && x < r.r && y >= r.t && y < r.b);
  const frac = (l, t, r, b, skip) => { let n = 0, k = 0; for (let y = t + 2; y < b; y += 4) for (let x = l + 2; x < r; x += 4) { if (x < 0 || y < 0 || x > W || y > H) continue; n++; if (covered(x, y, skip)) k++; } return n ? k / n : null; };
  const race = window.HOC.state, cam = race.camera, cars = [];
  const mul = (m, v) => [0, 1, 2, 3].map((i) => m[i] * v[0] + m[4 + i] * v[1] + m[8 + i] * v[2] + m[12 + i] * v[3]);
  const project = (group, B) => { const o = B.origin, x = B.box_extent; let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
    for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) {
      let p = [(o[0] + i * x[0]) / 100, (o[2] + j * x[2]) / 100, (o[1] + k * x[1]) / 100, 1];
      p = mul(cam.projectionMatrix.elements, mul(cam.matrixWorldInverse.elements, mul(group.matrixWorld.elements, p)));
      if (p[3] <= 0.1) return null;
      const sx = (p[0] / p[3] + 1) / 2 * W, sy = (1 - p[1] / p[3]) / 2 * H; l = Math.min(l, sx); r = Math.max(r, sx); t = Math.min(t, sy); b = Math.max(b, sy); }
    return { l, t, r, b }; };
  const mine = project(race.car.group, race.body); if (mine) cars.push({ who: 'mine', ...mine });
  if (race.opp) { const them = project(race.opp.car.group, race.opp.body); if (them) cars.push({ who: 'rival', ...them }); }
  const over = cars.map((c) => ({ who: c.who, box: [c.l, c.t, c.r, c.b].map(Math.round), f: frac(c.l, c.t, c.r, c.b, '#dsay'),   // the rival's speech bubble is part of the race (up 2.6 s at a time), as for the middle
    by: [...new Set(boxes.filter((r) => r.s !== '#dsay' && r.r > c.l && r.l < c.r && r.b > c.t && r.t < c.b).map((r) => r.s))] }));
  const ctl = []; for (const s of controls) { const e = document.querySelector(s); const r = e && rect(e); if (r) ctl.push({ s, ...r }); }
  return { centre: frac(centre[0] * W, centre[1] * H, centre[2] * W, centre[3] * H, '#dsay'), all: frac(0, 0, W, H),
    inCentre: [...new Set(boxes.filter((r) => r.s !== '#dsay' && r.r > centre[0] * W && r.l < centre[2] * W && r.b > centre[1] * H && r.t < centre[3] * H).map((r) => r.s))],
    over, ctl, W, H };
}"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass


def serve(root):
    class S(socketserver.ThreadingTCPServer):
        daemon_threads = True
        allow_reuse_address = True
    s = S(('127.0.0.1', 0), functools.partial(Quiet, directory=root))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return 'http://127.0.0.1:%d' % s.server_address[1]


bad = 0


def check(name, ok, detail=''):
    global bad
    print(('ok   ' if ok else 'FAIL ') + name + ('  ' + detail if detail else ''))
    bad += not ok


READY = "()=>!!(window.HOC&&window.HOC.state&&window.HOC.state.kind==='drag'&&getComputedStyle(document.getElementById('loading')).display==='none')"


def run(browser, base, size, gear, shots, car):
    w, h, touch = SIZES[size]
    tag = size + '_' + gear
    ctx = browser.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch)
    ctx.add_init_script("try{localStorage.setItem('hoc.gearbox',%r)}catch(e){}" % gear)
    page = ctx.new_page()
    page.route('https://script.google.com/**', lambda r: r.abort())   # the shared score board: a check's runs stay off it
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(base + '/dragrace/' + ('?car=' + car if car else ''))
    page.wait_for_function(READY, timeout=180000)
    time.sleep(1.5)
    shot = lambda n: shots and page.screenshot(path=os.path.join(shots, tag + '_' + n + '.png'))
    shot('1_first')
    page.evaluate("()=>{const b=document.getElementById('dftuego'); if(b && b.offsetParent) b.click()}")
    time.sleep(0.6)
    shot('2_staged')
    controls = lambda: page.evaluate(MEASURE, [HUD, CENTRE, CONTROLS])
    staged = controls()
    page.evaluate('()=>window.HOC.dragBot()')
    seen = []
    for i, dist in enumerate((3, 40, 140, 300)):
        page.wait_for_function('(d)=>{const r=window.HOC.state; return (r.v.pos[0]-r.x0)/100>=d || !!r.over || r.run.done}', arg=dist, timeout=90000)
        seen.append(controls())
        shot('3_run%d' % i)
    worst = max(seen, key=lambda m: m['centre'])
    check(tag + ': the middle of the screen is free while the car runs', worst['centre'] <= CENTRE_MAX,
          'covered %.1f %% (screen %.0f %%) %s' % (worst['centre'] * 100, worst['all'] * 100, ' '.join(worst['inCentre'])))
    for who in ('mine', 'rival'):
        f = [c for m in seen for c in m['over'] if c['who'] == who and c['f'] is not None]
        c = max(f, key=lambda x: x['f']) if f else None
        check(tag + ': ' + who + ' car clear of the HUD', bool(c) and c['f'] <= CAR_MAX, 'worst %.0f %% covered %s' % (c['f'] * 100, ' '.join(c['by'])) if c else 'never on screen')
    if touch:
        hit = []
        small = []
        out = []
        for m in [staged] + seen[:2]:
            c = m['ctl']
            for k, a in enumerate(c):
                if min(a['r'] - a['l'], a['b'] - a['t']) < THUMB:
                    small.append(a['s'])
                if a['l'] < 0 or a['t'] < 0 or a['r'] > w or a['b'] > h:
                    out.append(a['s'])
                hit += [a['s'] + ' x ' + b['s'] for b in c[k + 1:] if min(a['r'], b['r']) - max(a['l'], b['l']) > 1 and min(a['b'], b['b']) - max(a['t'], b['t']) > 1]
        check(tag + ': controls on screen, thumb sized, apart', not (hit or small or out),
              ' '.join(sorted(set(['overlap ' + x for x in hit] + ['small ' + x for x in small] + ['off ' + x for x in out]))))
    page.wait_for_function('()=>{const r=window.HOC.state; return !!r.over}', timeout=90000)
    time.sleep(3)
    shot('4_slip')
    check(tag + ': no page errors', not errors, ' | '.join(errors[:3]))
    ctx.close()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--shots')
    ap.add_argument('--only', default='844,740,932,desk')
    ap.add_argument('--gear', default='paddles,clutch')
    ap.add_argument('--car')
    ap.add_argument('--root', default=ROOT, help='measure another checkout (the before picture)')
    a = ap.parse_args()
    if a.shots:
        os.makedirs(a.shots, exist_ok=True)
    base = serve(a.root)
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, args=ARGS)
        for size in a.only.split(','):
            for gear in a.gear.split(','):
                run(browser, base, size, gear, a.shots, a.car)
        browser.close()
    sys.exit(1 if bad else 0)


main()
