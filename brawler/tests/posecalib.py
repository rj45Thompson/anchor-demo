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
    page.evaluate("() => { const g = __suds.g; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; f.x = g.players[0].x + 40; }); g.spawnT = 1e9; }"); page.evaluate("() => __adv(60)")
    page.evaluate("async () => { window.__A = await import('/anim/anim.js'); }")
    # numeric calibration: after each edit, where do the feet, hands and head go relative to the hips, along the way Suds faces (fwd) and up (up), in metres
    JS = """([edits]) => { const g = __suds.g, p = g.players[0]; p.face = 1; const pu = __suds.view.puppets.get(p.id), A = window.__A;
      pu.actor.poseMod = edits.length ? (P) => edits.forEach(([b, x, y, z]) => A.bendBone(P, b, x, y, z, 1)) : null; return 0; }"""
    READ = """() => { const pu = __suds.view.puppets.get(__suds.g.players[0].id); const out = {}; const T = __suds.view.v.constructor; const v = new T(), h = new T();
      let hips = null; pu.root.traverse((o) => { if (/Hips$/.test(o.name)) hips = o; }); hips.getWorldPosition(h);
      for (const n of ['LeftFoot', 'RightFoot', 'LeftHand', 'RightHand', 'Head', 'LeftLeg', 'LeftForeArm']) { let b = null; pu.root.traverse((o) => { if (o.name.endsWith(n)) b = o; }); if (b) { b.getWorldPosition(v); out[n] = [+(v.x - h.x).toFixed(2), +(v.y - h.y).toFixed(2)]; } }
      return out; }"""
    HY = """() => { const pu = __suds.view.puppets.get(__suds.g.players[0].id); const T = __suds.view.v.constructor, h = new T(); let hips = null; pu.root.traverse((o) => { if (/Hips$/.test(o.name)) hips = o; }); hips.getWorldPosition(h); return [+h.y.toFixed(3), +pu.actor.pose[1].toFixed(3), +pu.actor.pose[0].toFixed(3), +pu.actor.pose[2].toFixed(3)]; }"""
    page.evaluate("() => { __suds.view.puppets.get(__suds.g.players[0].id).actor.poseMod = null; }"); page.evaluate("() => __adv(4)"); print('hips y, pose y, x, z baseline', page.evaluate(HY))
    page.evaluate("() => { __suds.view.puppets.get(__suds.g.players[0].id).actor.poseMod = (P) => { P[1] -= 10; }; }"); page.evaluate("() => __adv(4)"); print('hips after P[1] -= 10', page.evaluate(HY))
    V = [[('RightArm', 0, 0, 1.0)], [('RightArm', 0, 0, -1.0)], [('RightArm', 1.0, 0, 0)], [('RightUpLeg', 1.0, 0, 0)], [('RightLeg', 1.2, 0, 0)], [('LeftForeArm', 0, 1.2, 0)], [('LeftForeArm', 0, -1.2, 0)], [('LeftForeArm', 0, 0, 1.2)]]
    for ed in V:
        page.evaluate(JS, [ed]); page.evaluate("() => __adv(4)"); r = page.evaluate(READ)
        print(ed, {k: v for k, v in r.items() if k in ('RightFoot', 'RightHand', 'LeftHand', 'LeftForeArm')})
    b.close(); sys.exit(0)
