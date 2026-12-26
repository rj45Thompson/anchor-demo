# What makes a foe at the back of the lane look washed out? Hide each scene object in turn and see which one changes the foe's own pixels most.   py -3 brawler/tests/culprit.py [local|url]
import io, sys, os, http.server, functools, socket, threading
import numpy as np
from playwright.sync_api import sync_playwright
from PIL import Image
BASE = sys.argv[1] if len(sys.argv) > 1 else 'local'
if BASE == 'local':
    ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
    class Q(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
        def log_message(self, *a): pass
    with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
    threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start(); BASE = f'http://127.0.0.1:{PORT}/brawler/'
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); page = b.new_page(viewport={'width': 844, 'height': 390})
    page.goto(BASE + '?autostart=story&intro=0&cloth=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    page.evaluate("() => { const g = __suds.g, C = __suds.core, p = g.players[0]; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.fighters = [p]; p.hp = 1e5; p.x = 22.2; p.z = 2; p.face = 1; const f = C.spawnForTest(g, 'pigeon', 24, 0.3); f.hp = f.max = 1e6; f.frozen = true; f.face = -1; window.__ff = f; }"); page.wait_for_timeout(1500)
    def shot(): return np.asarray(Image.open(io.BytesIO(page.screenshot())).convert('RGB')).astype(int)
    A = shot(); page.evaluate("() => { __suds.view.puppets.get(window.__ff.id).root.visible = false; }"); B = shot(); page.evaluate("() => { __suds.view.puppets.get(window.__ff.id).root.visible = true; }")
    bb = page.evaluate("() => { const f = window.__ff, V = __suds.view, a = V.screen(f.x, 0.1, f.z), b = V.screen(f.x, 1.8, f.z); return [a.x, b.y, a.y]; }"); x0, x1, y0, y1 = int(bb[0] - 45), int(bb[0] + 45), int(bb[1]), int(bb[2])
    box = np.zeros(A.shape[:2], bool); box[max(0, y0):y1, max(0, x0):x1] = True
    mask = (np.abs(A - B).sum(axis=2) > 60) & box; print('foe pixels', int(mask.sum()), 'box', x0, x1, y0, y1)
    objs = page.evaluate("""() => { const V = __suds.view, out = []; window.__objs = []; const add = (o, where) => { window.__objs.push(o); out.push([window.__objs.length - 1, where + ':' + (o.name || o.type) + (o.isMesh ? '/' + (o.material && o.material.type) + '/ro' + o.renderOrder + (o.material && o.material.transparent ? '/transp' : '') : '') + '/ch' + o.children.length]); };
      V.scene.children.forEach((c) => { add(c, 'scene'); }); if (V.area) V.area.group.children.forEach((c) => add(c, 'area')); return out; }""")
    res = []
    for i, name in objs:
        was = page.evaluate("(i) => { const o = window.__objs[i]; const v = o.visible; o.visible = false; return v; }", i); C = shot(); page.evaluate("([i, v]) => { window.__objs[i].visible = v; }", [i, was])
        m = mask & (np.abs(A - C).sum(axis=2) > 6); res.append((int(m.sum()), float(np.abs(A - C)[mask].mean()) if mask.sum() else 0, name))
    res.sort(reverse=True)
    for n, d, name in res[:10]: print(f'{n:6d} foe px change, mean {d:5.1f}  hiding {name}', flush=True)
    b.close()
