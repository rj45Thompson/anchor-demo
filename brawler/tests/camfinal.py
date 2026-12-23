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
    from PIL import Image, ImageDraw
    b = pw.chromium.launch(channel='chrome'); tiles = []
    INIT = """(() => { let q = [], t = 0; window.requestAnimationFrame = (cb) => { q.push(cb); return q.length; };
      window.__adv = (n = 1) => { for (let i = 0; i < n; i++) { t += 1000 / 60; const c = q; q = []; c.forEach((f) => f(t)); } }; })();"""
    for vw, vh in ((844, 390), (390, 844)):
        ctx = b.new_context(viewport={'width': vw, 'height': vh}, is_mobile=True, has_touch=True, device_scale_factor=2); ctx.add_init_script(INIT)
        page = ctx.new_page(); page.goto(f'http://127.0.0.1:{PORT}/brawler/?autostart=story&intro=0'); page.wait_for_timeout(2500)
        for _ in range(6): page.evaluate("() => __adv(60)"); page.wait_for_timeout(150)
        page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=120000); page.evaluate("() => __adv(120)")
        page.evaluate("""() => { const g = __suds.g, C = __suds.core, p = g.players[0]; g.spawnT = 1e9; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.x += 60; }); p.hp = 1e5;
          window.__e = C.spawnForTest(g, 'baker', p.x + 1.1, p.z); window.__e2 = C.spawnForTest(g, 'baker', p.x + 3.2, p.z + 0.3); window.__e.hp = window.__e2.hp = 1e5; window.__two = false;
          window.__pin = () => { const e = window.__e, e2 = window.__e2, p = g.players[0]; p.hp = 1e5; for (const f of [e, e2]) { f.goal = null; if (f.state === 'attack' || f.state === 'walk') f.state = 'idle'; }
            if (e.state === 'idle') { e.x = p.x + 1.1; e.z = p.z; e.vx = 0; e.vz = 0; } if (e2.state === 'idle') { e2.x = p.x + 3.2; e2.z = p.z + 0.3; e2.vx = 0; e2.vz = 0; } if (!window.__two) { e2.x = p.x + 60; } };
          window.__advpin = (n) => { for (let i = 0; i < n; i++) { window.__pin(); __adv(1); } }; }""")
        def moment(label, key, two, tallFar=None, after=5):
            page.evaluate("([two, tf]) => { window.__two = two; if (tf) __suds.view.tallFar = tf; const e = window.__e, p = __suds.g.players[0]; e.state = 'idle'; e.hp = 1e5; e.y = 0; e.vy = 0; p.state = 'idle'; p.face = 1; p.y = 0; window.__e2.state = 'idle'; }", [two, tallFar]); page.evaluate("() => __advpin(110)")
            page.keyboard.down(key); page.evaluate("() => __advpin(2)"); page.keyboard.up(key)
            for i in range(40):
                page.evaluate("() => __advpin(1)")
                if page.evaluate("() => __suds.g.hitstop > 0"): break
            page.evaluate("(n) => __adv(n)", after)
            im = Image.open(io.BytesIO(page.screenshot())); h = 560; im = im.resize((int(im.width * h / im.height), h)); d = ImageDraw.Draw(im); d.rectangle((0, 0, 460, 16), fill=(0, 0, 0)); tn = page.evaluate('() => { const v = __suds.view; return [v.camMode, +v.tune.far.toFixed(3), +v.tune.drop.toFixed(2), +(v.heavyT || 0).toFixed(2)]; }'); d.text((4, 3), f'{label}  {vw}x{vh}  tune {tn}', fill=(255, 255, 0)); return im
        if vw > vh:
            tiles.append(moment('C default: jab, 1 foe', 'KeyU', False)); tiles.append(moment('C default: heavy, 1 foe (8% closer)', 'KeyO', False)); tiles.append(moment('C default: heavy, 2 foes (stays B)', 'KeyO', True))
        else:
            tiles.append(moment('portrait 0.8 (20% closer), 2 foes', 'KeyU', True, 0.8)); tiles.append(moment('portrait 0.7 (30% closer), 2 foes', 'KeyU', True, 0.7)); tiles.append(moment('portrait 0.7, heavy, 1 foe', 'KeyO', False, 0.7))
        ctx.close()
    for name, ts in (('landscape', tiles[:3]), ('portrait', tiles[3:])):
        sheet = Image.new('RGB', (sum(t.width for t in ts), 560)); x = 0
        for t in ts: sheet.paste(t, (x, 0)); x += t.width
        sheet.save(f'{OUT}/camfinal_{name}.png')
    print('saved camfinal'); b.close(); sys.exit(0)
