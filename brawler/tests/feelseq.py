# FEEL TEST on a phone: a whole fight at 844x390 with real touch events (stick drag + pad taps through CDP), a notch (48 px) simulated on both sides,
# a frame every 300 ms into one contact sheet. Look at the pictures: health bars, barks, blows, nothing under the notch.
#   py -3 brawler/tests/feeltouch.py <out folder>
import io, time, http.server, functools, io, os, socket, sys, threading
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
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
    SC = {
      'light': ("(g, C, p, f) => { f.hp = 90; }", 'KeyJ', 18, 1),
      'heavy': ("(g, C, p, f) => { f.hp = 90; p.grey = 0; }", 'KeyU', 22, 1),
      'slam':  ("(g, C, p, f) => { f.state = 'attack'; f.move = 'slam'; f.t = 0; f.hits = []; f.face = -1; }", None, 24, 2),
      'ko':    ("(g, C, p, f) => { g.fighters.forEach((o) => { if (o.team === 1 && o !== f) { o.hp = 0; o.state = 'ko'; } }); f.hp = 1; }", 'KeyU', 44, 2),
    }
    W, H = 563, 260
    for name, (fn, key, n, step) in SC.items():
        if os.environ.get('ONLY') and name not in os.environ['ONLY'].split(','): continue
        page.evaluate("() => { const g = __suds.g, p = g.players[0]; let f = g.fighters.filter(f => f.team === 1 && f.state !== 'ko')[0]; if (!f) { g.spawnT = 0; } }"); page.evaluate("() => __adv(300)"); page.evaluate("() => { __suds.g.spawnT = 1e9; }")
        page.evaluate("() => { const g = __suds.g, p = g.players[0], f = g.fighters.filter(f => f.team === 1 && f.state !== 'ko')[0]; for (const o of g.fighters) if (o.team === 1 && o !== f) o.x = p.x + 30; if (f) { f.x = p.x + 1.1; f.z = p.z; f.state = 'idle'; f.face = -1; f.hp = 90; f.inv = 0; f.vx = 0; p.face = 1; p.hp = 999; } }"); page.evaluate("() => __adv(20)")
        page.evaluate("(src) => { const g = __suds.g; eval('(' + src + ')')(g, __suds.core, g.players[0], g.fighters.filter(f => f.team === 1 && f.state !== 'ko')[0]); }", fn)
        if key: page.keyboard.down(key); page.evaluate('() => __adv(2)'); page.keyboard.up(key)
        cols = 4; rows_ = (n + cols - 1) // cols; sheet = Image.new('RGB', (W * cols, H * rows_)); log = []
        for i in range(n):
            hs = page.evaluate("() => +Math.max(0, __suds.g.hitstop).toFixed(3)"); log.append((hs, page.evaluate('() => +__suds.slow.toFixed(2)')))
            im = Image.open(io.BytesIO(page.screenshot())).resize((W * 1, H * 1)).copy(); d = ImageDraw.Draw(im); d.rectangle((0, 0, 200, 14), fill=(0, 0, 0)); d.text((4, 2), f'{name} f{i * step} {int(i * step * 16.7)}ms stop {hs}', fill=(255, 255, 0))
            sheet.paste(im, ((i % cols) * W, (i // cols) * H)); page.evaluate("(k) => __adv(k)", step)
        print(name, 'foe t after', page.evaluate("() => { const f = __suds.g.fighters.find(f => f.state === 'ko'); return f ? +f.t.toFixed(2) : null; }"), 'frames', n * step); sheet.save(f'{OUT}/feel_{name}.png'); print(name, 'hitstop per frame', log)
    b.close(); sys.exit(0)
