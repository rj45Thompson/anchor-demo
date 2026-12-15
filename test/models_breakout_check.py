"""Resume Breakout draws the player's ship with the CC0 Meshy render, at both sizes.
    py -3 test/models_breakout_check.py
Sizes and collision are not the pictures' business: the ship stays as wide as the old hull (4.3 units)."""
import functools, http.server, os, socketserver, sys, threading
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
srv.daemon_threads = True
threading.Thread(target=srv.serve_forever, daemon=True).start()
bad = []
def ok(cond, what):
    print(('ok   ' if cond else 'FAIL ') + what)
    if not cond: bad.append(what)

SEEN = """() => { const h = ship.userData.hull; if (!h) return null;
  const top = h.children[h.children.length - 1], p = top.geometry.parameters;
  return { src: top.material.map.image.src, height: p.height,
           toys: ship.userData.toys.filter(m => m.visible).length }; }"""

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    for dev, size, vp, kw in (('desktop', 'pc', (1280, 720), {}),
                              ('phone', 'phone', (844, 390), dict(has_touch=True, is_mobile=True))):
        pg = b.new_page(viewport=dict(width=vp[0], height=vp[1]), **kw)
        asked, errs = [], []
        pg.on('request', lambda r: asked.append(r.url) if 'models-cc0' in r.url else None)
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/games/resume-arkanoid.html')
        pg.wait_for_timeout(2500)
        ok(not asked, f'{dev}: no model picture is fetched before START')
        card = pg.text_content('#about')
        ok(all(w in card for w in ('CC0', 'ogaitsorrab')), f'{dev}: the About card credits the model')
        pg.click('#go')
        pg.wait_for_timeout(6000)
        ship = pg.evaluate(SEEN)
        ok(bool(ship) and f'/{size}/cinder.webp' in ship['src'], f'{dev}: the ship is the {size} cinder render')
        ok(bool(ship) and abs(ship['height'] - 4.3) < 0.01, f'{dev}: the ship is as wide as the old wings')
        ok(bool(ship) and ship['toys'] == 0, f'{dev}: the old blocks are hidden')
        fps = pg.evaluate("""() => new Promise(done => { let n = 0; const t0 = performance.now();
          (function f(t) { n++; t - t0 < 3000 ? requestAnimationFrame(f) : done(n * 1000 / (t - t0)); })(t0); })""")
        ok(fps >= 55, f'{dev}: {fps:.0f} frames a second')
        ok(not errs, f'{dev}: no page errors {errs[:2]}')
        pg.close()
    b.close()
print('all pass' if not bad else f'{len(bad)} failed')
sys.exit(1 if bad else 0)
