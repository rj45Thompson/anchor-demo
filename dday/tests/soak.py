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

bad = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True,
                          args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-precise-memory-info'])
    kw = dict(viewport={'width': 915, 'height': 412}, is_mobile=True, has_touch=True) if KIND == 'phone' else dict(viewport={'width': 1280, 'height': 720})
    ctx = b.new_context(**kw); ctx.add_init_script(INIT)
    page = ctx.new_page(); page.on('pageerror', lambda e: bad.append(str(e)))
    page.goto(URL)
    page.wait_for_function('window.__dday', timeout=90000)
    page.wait_for_timeout(1500)
    page.locator('#go').click() if page.locator('#go').is_visible() else None
    page.wait_for_function('__dday.S.mode === "play"', timeout=30000)
    page.evaluate('__dday.battle.wave = 0')
    page.evaluate(DRIVE)
    rows = []
    for k in range(SECS // 10 + 1):
        page.wait_for_timeout(10000)
        if k == 6: page.evaluate('__dday.battle.t = 300')   # into the flak and the storm
        r = page.evaluate(SAMPLE); r['at'] = (k + 1) * 10; rows.append(r)
        print(f"{r['at']:4d}s fps {r['fps']:5.1f} nodes {r['nodes']} mesh {r['meshes']} spr {r['sprites']} mats {r['mats']} tex {r['texs']} "
              f"gGeo {r['gGeo']} gTex {r['gTex']} calls {r['calls']} tris {r['tris']} rounds {r['rounds']} en {r['enemies']} wave {r['wave']} "
              f"src {r['c']['src']}/{r['c']['srcEnded']} gain {r['c']['gain']} flt {r['c']['filt']} lis {r['c']['listeners']} tmo {r['c']['timeouts']} heap {r['heap'] // 1048576}M", flush=True)
    page.screenshot(path=str(OUT / f'soak-{KIND}.png'))
    json.dump(rows, open(OUT / f'soak-{KIND}.json', 'w'))
    b.close()

# verdict: frame time at the end vs at 20 s; counts at minute 3 vs minute 1 (a fight that stays the same size stays flat)
def at(s): return min(rows, key=lambda r: abs(r['at'] - s))
a, z = at(20), rows[-1]
ft = lambda r: 1000 / max(r['fps'], 1)
if ft(z) > ft(a) * 1.25: bad.append(f'frame time {ft(a):.1f} ms at 20 s -> {ft(z):.1f} ms at {z["at"]} s')
m1, m3 = at(60), rows[-1]
for k in ['mats', 'texs', 'gGeo', 'gTex', 'sprites', 'nodes']:
    if m3[k] > m1[k] * 1.3 + 8: bad.append(f'{k} grows {m1[k]} -> {m3[k]}')
open_nodes = lambda r: r['c']['src'] - r['c']['srcEnded']
if open_nodes(m3) > open_nodes(m1) * 1.3 + 8: bad.append(f'audio sources that never ended {open_nodes(m1)} -> {open_nodes(m3)}')
if m3['c']['listeners'] > m1['c']['listeners'] * 1.2 + 20: bad.append(f'listeners grow {m1["c"]["listeners"]} -> {m3["c"]["listeners"]}')
print('SOAK', 'FAIL ' + '; '.join(bad) if bad else 'ok flat')
sys.exit(1 if bad else 0)
