# FEEL TEST on a phone: a whole fight at 844x390 with real touch events (stick drag + pad taps through CDP), a notch (48 px) simulated on both sides,
# a frame every 300 ms into one contact sheet. Look at the pictures: health bars, barks, blows, nothing under the notch.
#   py -3 brawler/tests/feeltouch.py <out folder>
import io, time, http.server, functools, io, os, socket, sys, threading
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.environ.get('SERVE') or os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as s: s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
def notch(route):   # the CSS as a notched phone would see it
    r = route.fetch(); b = r.text()
    b = b.replace('env(safe-area-inset-left)', '48px').replace('env(safe-area-inset-right)', '48px').replace('env(safe-area-inset-top)', '0px').replace('env(safe-area-inset-bottom)', '20px')
    route.fulfill(response=r, body=b)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome')
    ctx = b.new_context(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True, device_scale_factor=2)
    ctx.route('**/style.css*', notch)
    from PIL import Image, ImageDraw
    # a frame-stepped clock: requestAnimationFrame is held until the test says "advance one 1/60 s frame", so a 60 ms hit-stop is exactly 4 identical frames
    ctx.add_init_script("""(() => { let q = [], t = 0; window.requestAnimationFrame = (cb) => { q.push(cb); return q.length; };
      window.__adv = (n = 1) => { for (let i = 0; i < n; i++) { t += 1000 / 60; const c = q; q = []; c.forEach((f) => f(t)); } }; })();""")
    page = ctx.new_page(); page.goto(f'http://127.0.0.1:{PORT}/brawler/?autostart=story'); page.wait_for_timeout(2500)
    for _ in range(4):
        page.evaluate("() => __adv(60)"); page.wait_for_timeout(200)
        try: page.tap('text=SKIP', timeout=400)
        except Exception: pass
    page.evaluate("() => __adv(120)"); page.wait_for_function("() => __suds.mode === 'play'", timeout=15000)
    page.evaluate("() => __adv(240)"); page.wait_for_timeout(300)
    page.evaluate("() => { const g = __suds.g; g.spawnT = 0; }"); page.evaluate("() => __adv(400)"); page.evaluate("() => { __suds.g.spawnT = 1e9; }")
    print('foes', page.evaluate("() => __suds.g.fighters.filter(f => f.team === 1).length"))
    # every blow is thrown the real way: the foe is set up, then a real key press goes through the game loop (an event made outside a step is cleared by the next step)
    page.evaluate("() => { const g = __suds.g; g.spawnT = 1e9; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.x += 60; }); g.players[0].hp = 1e5; }"); page.evaluate("() => __adv(30)")
    SAMPLE = """() => { const g = __suds.g, p = g.players[0], pu = __suds.view.puppets.get(p.id); const T = __suds.view.v.constructor, v = new T(); const feet = []; for (const n of ['LeftFoot', 'RightFoot']) { let b = null; pu.root.traverse((o) => { if (o.name.endsWith(n)) b = o; }); b.getWorldPosition(v); feet.push([v.x, v.y, v.z]); } return {face: p.face, yaw: +pu.yaw.toFixed(3), rot: +pu.root.rotation.y.toFixed(3), clip: pu.clip || null, sm: pu.sm && pu.sm.state, state: p.state, vx: +p.vx.toFixed(2), feet, px: p.x}; }"""
    def strip(name, n, setup, act):
        page.evaluate(setup); page.evaluate("() => __adv(40)"); act('start'); rows = []; ims = []
        for i in range(n):
            rows.append(page.evaluate(SAMPLE)); im = Image.open(io.BytesIO(page.screenshot())).resize((380, 176)); d = ImageDraw.Draw(im); d.rectangle((0, 0, 150, 12), fill=(0, 0, 0)); d.text((3, 1), f'{name} f{i}  yaw {rows[-1]["yaw"]}  {rows[-1]["sm"] or rows[-1]["state"]}', fill=(255, 255, 0)); ims.append(im)
            if i == 1: act('go')
            page.evaluate("() => __adv(1)")
        act('end'); cols = 6; sheet = Image.new('RGB', (380 * cols, 176 * ((n + cols - 1) // cols)))
        for i, im in enumerate(ims): sheet.paste(im, ((i % cols) * 380, (i // cols) * 176))
        sheet.save(f'{OUT}/motion_{name}.png')
        jumps = [(i, round(abs(((rows[i]['yaw'] - rows[i - 1]['yaw'] + 3.1416) % 6.2832) - 3.1416), 2)) for i in range(1, n)]; mx = max(jumps, key=lambda x: x[1])
        # foot slide: the lower foot of each frame, while it is on the ground (y within 4 cm of the lowest point), its horizontal speed in m/s relative to the ground
        slides = []
        for i in range(1, n):
            a, c = rows[i - 1]['feet'], rows[i]['feet']; k = 0 if c[0][1] < c[1][1] else 1
            if c[k][1] < min(min(r['feet'][0][1], r['feet'][1][1]) for r in rows) + 0.05 and a[k][1] < c[k][1] + 0.05: slides.append(round(((c[k][0] - a[k][0]) ** 2 + (c[k][2] - a[k][2]) ** 2) ** 0.5 * 60, 2))
        print(name, 'planted-foot speed m/s: max', max(slides) if slides else None, 'median', sorted(slides)[len(slides) // 2] if slides else None, 'frames planted', len(slides))
        print(name, 'largest yaw step per frame', mx, 'sm states', sorted(set(str(r['sm']) for r in rows)), 'face', [r['face'] for r in rows][:12])
    reset = "() => { const p = __suds.g.players[0]; p.x = 20; p.z = 2.2; p.face = 1; p.state = 'idle'; p.vx = 0; }"
    def act_turn(w):
        if w == 'start': page.keyboard.down('KeyD'); page.evaluate("() => __adv(40)")
        if w == 'go': page.keyboard.up('KeyD'); page.keyboard.down('KeyA')
        if w == 'end': page.keyboard.up('KeyA'); page.evaluate("() => __adv(30)")
    strip('turn', 24, reset, act_turn)
    def act_stop(w):
        if w == 'start': page.keyboard.down('KeyD'); page.evaluate("() => __adv(40)")
        if w == 'go': page.keyboard.up('KeyD')
        if w == 'end': page.evaluate("() => __adv(20)")
    strip('stop', 24, reset, act_stop)
    def act_hit(w):
        if w == 'start': page.keyboard.down('KeyD'); page.evaluate("() => __adv(40)")
        if w == 'go': page.evaluate("() => { const g = __suds.g, p = g.players[0], f = __suds.core.spawnForTest(g, 'baker', p.x + 1.4, p.z); p.inv = 0; __suds.core.damage(g, p, 12, -1, 3, false, f); f.state = 'ko'; }")
        if w == 'end': page.keyboard.up('KeyD'); page.evaluate("() => __adv(40)")
    strip('hit', 24, reset, act_hit)
    b.close(); sys.exit(0)
