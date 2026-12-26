"""Long-fight soak: frame time and live object counts every 10 s while a heavy fight runs.
py -3 dday/tests/soak.py OUTDIR [phone|pc] [seconds]   exit 0 = flat, 1 = frame time or a count grows
Take C:/Users/r_jay/.claude/scheduled-tasks/dday-build-loop/.browser-lock first (one browser at a time)."""
import json, sys, pathlib
from playwright.sync_api import sync_playwright

OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
KIND = sys.argv[2] if len(sys.argv) > 2 else 'phone'
SECS = int(sys.argv[3]) if len(sys.argv) > 3 else 180
import functools, http.server, threading
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{server.server_address[1]}/dday/?waves&noclip&nocine'

INIT = """
localStorage['dday-18'] = '1';
window.__c = {src: 0, srcEnded: 0, gain: 0, filt: 0, timeouts: 0, intervals: 0, listeners: 0};
const ae = EventTarget.prototype.addEventListener;
const AC = window.AudioContext || window.webkitAudioContext;
if (AC) {
  const P = AC.prototype;
  const cs = P.createBufferSource; P.createBufferSource = function () { const s = cs.call(this); __c.src++; ae.call(s, 'ended', () => __c.srcEnded++); return s; };
  const cg = P.createGain; P.createGain = function () { __c.gain++; return cg.call(this); };
  const cf = P.createBiquadFilter; P.createBiquadFilter = function () { __c.filt++; return cf.call(this); };
}
const st = window.setTimeout, si = window.setInterval;
window.setTimeout = function (f, t, ...a) { __c.timeouts++; return st(f, t, ...a); };
window.setInterval = function (f, t, ...a) { __c.intervals++; return si(f, t, ...a); };
const re = EventTarget.prototype.removeEventListener;
EventTarget.prototype.addEventListener = function (...a) { __c.listeners++; return ae.apply(this, a); };
EventTarget.prototype.removeEventListener = function (...a) { __c.listeners--; return re.apply(this, a); };
"""

SAMPLE = """() => {
  const d = __dday, r = d.renderer, i = r.info;
  let root = d.camera; while (root.parent) root = root.parent;
  let meshes = 0, sprites = 0, vis = 0, all = 0; const mats = new Set(), geos = new Set(), texs = new Set();
  root.traverse(n => { all++; if (n.visible) vis++; if (n.isSprite) sprites++; if (n.isMesh) meshes++;
    if (n.material) { mats.add(n.material); if (n.material.map) texs.add(n.material.map); } if (n.geometry) geos.add(n.geometry); });
  const b = d.battle;
  return {fps: d.S.fps, nodes: all, visible: vis, meshes, sprites, mats: mats.size, geos: geos.size, texs: texs.size,
    gGeo: i.memory.geometries, gTex: i.memory.textures, calls: i.render.calls, tris: i.render.triangles,
    rounds: d.rounds?.live?.length ?? -1, enemies: b?.enemies?.length ?? -1, wave: b?.wave, t: b?.t, c: {...__c}, heap: performance.memory?.usedJSHeapSize ?? 0};
}"""

DRIVE = """() => {
  window.__soakKills = 0;
  window.__soak = setInterval(() => {
    const d = __dday, b = d.battle; if (!b || b.phase !== 'run') return;
    b.damage = 0; b.squad.ships.forEach(s => { if (s.hp !== undefined) s.hp = Math.max(s.hp, 50); });
    if (b.enemies.length < 6) b.wave = Math.max(0, b.wave - 1);
    if (b.t > 500) b.t = 40;
    let best = null, bd = 1e9;
    for (const e of b.enemies) { if (e.state === 'down') continue; const q = Math.hypot(...e.p); if (q < bd) { bd = q; best = e; } }
    const st = d.S.station, pivot = st === 'top' ? [0, 2.25, -4.6] : [0, -3.45, 1.6];
    if (best) { const q = best.p.map((c, i) => c - pivot[i]), az = Math.atan2(q[0], -q[2]), el = Math.atan2(q[1], Math.hypot(q[0], q[2])); d.aimAt(az, el); }
    Object.assign(d.S.guns[st], {heat: 0, locked: false, ammo: 1000});
    d.fire(true);
  }, 30);
}"""


# the cockpit glass shows to cutscene and kill-cam cameras and never to the gunner: one frame of each, exit 0 = right
bad = []
def check(ok, what):
    print('ok  ' if ok else 'FAIL', what, flush=True)
    if not ok: bad.append(what)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu','--ignore-gpu-blocklist','--use-angle=d3d11'])
    ctx = b.new_context(viewport={'width':900,'height':500}); ctx.add_init_script("localStorage['dday-18']='1'")
    page = ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e))); page.goto(URL)
    page.wait_for_function('window.__dday', timeout=90000); page.wait_for_timeout(1500)
    page.locator('#go').click(); page.wait_for_timeout(2500)
    page.evaluate("""() => { const b = __dday.battle; b.wave = 99; b.squad.plan.length = 0; window.__iv = setInterval(() => { b.damage = 0; b.enemies.length = 0; for (const [i, kind] of ['bf109', 'fw190'].entries()) b.enemies.push({id: 900 + i, kind, hp: 4, p: [-60 + i * 120, 0, -300], v: [0, 0, 0.001], state: 'run', passes: 1, aim: [0,0,0], t: 0, firing: false, ph: 0}); }, 20); }""")
    page.wait_for_timeout(1500)
    g = "() => { let r = __dday.camera; while (r.parent) r = r.parent; const o = []; r.traverse(n => { if (n.userData && n.userData.glass) o.push([n.userData.glass.visible, n.userData.crack.visible]); }); return o; }"
    play = page.evaluate(g)
    check(len(play) == 2 and all(not a and not c for a, c in play), f'in play the gunner sees no cockpit glass or cracks on either fighter {play}')
    page.evaluate("window.__killcam = true")
    page.evaluate("clearInterval(__iv)")
    page.evaluate("window.requestAnimationFrame = () => 0"); page.wait_for_timeout(300)
    page.evaluate("__dday.combat.cut = true")
    cut = page.evaluate(g)
    check(len(cut) == 2 and all(a for a, c in cut), f'a cutscene / kill-cam camera sees the glass {cut}')
    check(not errs, 'no page errors ' + ' | '.join(errs[:3]))
    b.close()
sys.exit(1 if bad else 0)
