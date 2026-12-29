"""Propellers: no still blade is left on any model, every aeroplane has turning ones; then four pictures 60 ms apart, enlarged, of our own ship in the dive, a bomber and a fighter near by.
py -3 dday/tests/props.py <folder>   (needs a gpu turn)"""
import base64, functools, http.server, io, pathlib, sys, threading
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops
OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True); bad = 0
class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(pathlib.Path(__file__).resolve().parents[2]))); threading.Thread(target=srv.serve_forever, daemon=True).start()
def check(ok, what):
    global bad; bad += not ok; print('ok  ' if ok else 'FAIL', what, flush=True)
# still blades: metal ahead of the engine, well outside the cowling. Measured from the most forward metal at each engine (engines and cowling: the numbers of the drawings)
LOOK = """async () => { const P = await import(new URL("js/planes.js", document.baseURI).href); await P.foesIn; const E = {b17: [[-7.5, -3.7, 3.6, 7.8], 1.05], b24: [[-11.6, -6.2, 6.2, 11.9], 1.2], p47: [[0], 1.1], spitfire: [[0], .95], bf109: [[0], .85], fw190: [[0], 1.05]}, seen = {}, d = __dday; window.__scene = d.friends[0].g.parent;
  const V = d.camera.position.constructor, v = new V(); window.__own = __scene.children.find((o) => o.userData.kind === 'b17' && !o.userData.tier);
  for (const g of [__own, ...d.friends.map((f) => f.g), ...d.fighters.map((f) => f.g), ...['bf109', 'fw190'].map((k) => P.makePlane(k, null, 'enemy'))]) { const k = g.userData.kind; if (!E[k]) { seen[k + ' drawn in code'] = {still: 0, turning: g.children.some((o) => o.name === 'propellers')}; continue; }
    (g.userData.levels || [g.children[0]]).forEach((L, i) => { const key = k + (g === __own ? ' our own' : ' level ' + (i + 1 + (g.userData.levels.length < 3 ? 1 : 0))); if (seen[key]) return; L.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), pts = [];
      L.traverse((n) => { if (!n.isMesh || n.name === 'propellers') return; const a = n.geometry.attributes.position, ix = n.geometry.index; for (let j = 0; j < (ix ? ix.count : a.count); j++) pts.push(v.fromBufferAttribute(a, ix ? ix.getX(j) : j).applyMatrix4(n.matrixWorld).applyMatrix4(inv).toArray()); });
      let still = 0; for (const x of E[k][0]) { const near = pts.filter((q) => Math.abs(q[0] - x) < 2), hub = near.filter((q) => Math.abs(q[0] - x) < .7), z = Math.min(...hub.map((q) => q[2])), tip = hub.filter((q) => q[2] < z + .3), cy = tip.reduce((s, q) => s + q[1], 0) / tip.length, cx = tip.reduce((s, q) => s + q[0], 0) / tip.length; const l = near.filter((q) => q[2] < z + .5 && Math.hypot(q[0] - cx, q[1] - cy) > E[k][1]); still += l.length; (window.__where ||= []).push([key, x, 'hub', cx.toFixed(2), cy.toFixed(2), z.toFixed(2), l.slice(0, 5).map((q) => q.map((n) => +n.toFixed(2)).join('/')).join(' ')].join(' ')); }
      if (k === 'b17') { const far = (s) => Math.min(...pts.filter((q) => q[0] * s > 9.6 && q[0] * s < 11.6).map((q) => q[2])); (window.__wings ||= {})[key] = [far(-1), far(1)].map((z) => +z.toFixed(2)); }
      seen[key] = {still, turning: g.children.some((o) => o.name === 'propellers')}; }); }
  return seen; }"""
# four pictures of what the game draws, 60 ms apart by the clock, with where the aeroplane was in each
SHOOT = """(who) => new Promise((done) => { const d = __dday, C = document.querySelector('canvas'), out = []; let last = -1e9; const P = d.camera.position.constructor; const f = (now) => { const g = who === 'own' ? __own : who === 'fighter' ? d.combat.planes.get(window.__foe) : d.friends[window.__ship].g; if (!g) return done(out);
  if (now - last >= 58) { last = now; const p = new P().setFromMatrixPosition(g.matrixWorld), dist = p.distanceTo(d.camera.position), q = p.project(d.camera), size = 13 * g.scale.x * (who === 'fighter' ? .45 : 1) / dist / Math.tan(d.camera.fov * Math.PI / 360) * C.height; const c = document.createElement('canvas'), s = Math.max(60, Math.min(C.height, size * 1.15)); c.width = c.height = 480; c.getContext('2d').drawImage(C, (q.x + 1) / 2 * C.width - s / 2, (1 - q.y) / 2 * C.height - s / 2, s, s, 0, 0, 480, 480); out.push([now, c.toDataURL('image/png'), Math.round(s), Math.round(dist)]); }
  out.length < 4 ? requestAnimationFrame(f) : done(out); }; requestAnimationFrame(f); })"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    c = b.new_context(viewport={'width': 1280, 'height': 720}, device_scale_factor=1); c.add_init_script("localStorage['dday-18'] = '1'"); g = c.new_page(); errs = []; g.on('pageerror', lambda e: errs.append(str(e)[:200]))
    g.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?noclip&fixedres&test=1'); g.wait_for_function('window.__dday && window.__warmDone', timeout=120000)
    r = g.evaluate(LOOK)
    if 'where' in sys.argv: print('\n'.join(g.evaluate('__where')))
    for k, x in sorted(r.items()): check(x['still'] == 0 and x['turning'], f"{k}: {x['still']} corners of still blade, turning propellers {x['turning']}")
    for k, (l, r2) in sorted(g.evaluate('__wings').items()): check(abs(l - r2) < .1, f'{k}: no fifth engine, the outer wings reach as far forward as each other ({l}, {r2})')
    def film(name, who):
        shots = g.evaluate(SHOOT, who); o = Image.new('RGB', (1930, 480)); ims = [Image.open(io.BytesIO(base64.b64decode(s[1].split(',')[1]))).convert('RGB') for s in shots]
        for i, im in enumerate(ims): o.paste(im, (i * 483, 0))
        o.save(OUT / f'{name}.png'); print('    ', name, 'ms apart', [round(b[0] - a[0]) for a, b in zip(shots, shots[1:])], 'cut', [s[2] for s in shots], 'px, metres', [s[3] for s in shots], flush=True)
    g.screenshot(path=str(OUT / 'title.png')); g.evaluate("window.__ship = __dday.friends.map((f, i) => [f.g.visible ? f.g.getWorldPosition(new __dday.camera.position.constructor()).distanceTo(__dday.camera.position) : 1e9, i]).sort((a, b) => a[0] - b[0])[0][1]")
    g.click('#go'); st = lambda w: g.wait_for_function('(() => { const g = __dday.battle.guard; return __dday.S.mode === "play" && ' + w + '; })()', timeout=60000, polling=20)
    st('g.stage === "drop" && g.t > 2'); g.screenshot(path=str(OUT / 'drop.png')); film('guard', 'own')
    st('g.stage === "fight" && g.t > .6'); g.evaluate("window.__ship = __dday.friends.map((f, i) => [f.g.visible ? f.g.position.length() : 1e9, i]).sort((a, b) => a[0] - b[0])[0][1]; __dday.aimAt(Math.atan2(__dday.friends[__ship].g.position.x, -__dday.friends[__ship].g.position.z), .02)"); g.wait_for_timeout(500); film('bomber', 'ship'); g.screenshot(path=str(OUT / 'fight.png'))
    g.evaluate("__dday.aimAt('nearest', {speed: 3, error: 0})"); g.wait_for_timeout(900); g.evaluate("window.__foe = [...__dday.battle.enemies].filter((e) => e.state === 'run').sort((a, b) => Math.hypot(...a.p) - Math.hypot(...b.p))[0]?.id"); film('fighter', 'fighter')
    check(not errs, f'no errors {errs[:2]}'); b.close()
sys.exit(bool(bad))
