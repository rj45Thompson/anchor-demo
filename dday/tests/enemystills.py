"""Can a fighter be found in a second? Phone-size stills (844x390, touch, DPR 2) of one fighter at far / middle / near range against sea, cloud and
city, with the markers hidden, assembled into one sheet. py -3 dday/tests/enemystills.py OUT.png [query]   (query e.g. 'plainfighters' for the old look)
Run it when no other session holds the fps turn."""
import sys, functools, http.server, threading, pathlib
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
OUT = pathlib.Path(sys.argv[1]); query = sys.argv[2] if len(sys.argv) > 2 else ''
SCENES = [('sea', 22), ('cloud', 150), ('city', 236)]     # battle clock: night sea, inside the storm, over the burning city
RANGES = [('far', 1500), ('mid', 700), ('near', 260), ('close', 95), ('head-on', 900)]   # head-on: a fast pass straight at the ship
SET = """([t, r, kind, head]) => { const d = __dday, b = d.battle; b.t = t; b.wave = 99; b.damage = 0;
  const cam = d.camera, dir = new cam.position.constructor(); cam.getWorldDirection(dir);
  const right = new cam.position.constructor().crossVectors(dir, cam.up).normalize();
  const at = cam.position.clone().addScaledVector(dir, r).addScaledVector(right, r * (head ? 0.25 : 0.5)).addScaledVector(cam.up, r * (head ? 0.05 : 0.06));   // a little right of the sight, so the glass does not hide it
  b.enemies.length = 0;
  b.enemies.push({id: 900 + r, kind, hp: 99, p: [at.x, at.y, at.z], v: head ? [-dir.x * 185, -dir.y * 185, -dir.z * 185] : [right.x * 3, right.y * 3, right.z * 3], out: [right.x * 3, right.y * 3, right.z * 3], state: head ? 'run' : 'away', passes: 9, aim: [0, 0, 0], t: 0, firing: false, ph: 1.3}); }"""
import numpy as np
def contrast(im, pos, W, H, half=28):
    # the plane's box (+-14 css px = 28 px at DPR 2) against the ring out to 40 css px: how far the plane stands out, in steps of the background
    g = np.asarray(im.convert('L'), dtype=float); cx = int((pos[0] + 1) / 2 * W); cy = int((1 - pos[1]) / 2 * H)
    if not (half + 52 < cx < W - half - 52 and half + 52 < cy < H - half - 52): return None
    R = half + 52; inner = g[cy - half:cy + half, cx - half:cx + half]; ring = g[cy - R:cy + R, cx - R:cx + R].copy(); ring[52:52 + 2 * half, 52:52 + 2 * half] = np.nan
    bg = np.nanmedian(ring); hi = np.percentile(inner, 97); lo = np.percentile(inner, 3)
    return round(max(abs(hi - bg), abs(lo - bg)) / (bg + 12), 2)
tiles = []; results = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    ctx = b.new_context(viewport={'width': 844, 'height': 390}, device_scale_factor=2, has_touch=True, is_mobile=True); ctx.add_init_script("localStorage['dday-18']='1'")
    pg = ctx.new_page(); pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?waves&noclip&nocine&fixedres&{query}'); pg.wait_for_function('window.__dday', timeout=240000); pg.wait_for_timeout(1500)
    pg.evaluate('__dday.start()'); pg.wait_for_timeout(2500)
    pg.add_style_tag(content='.bandit, .arrow, #calls, #goal, #chatter, #officer, #stations, #gauges, #touch, #stName, #sight { visibility: hidden !important; }')
    for sname, t in SCENES:
        for rname, r in RANGES:
            pg.evaluate(f'__dday.aimAt(0, {0.1 if sname == "city" else 0.35})'); pg.wait_for_timeout(1600); pg.evaluate(SET, [t, r, 'fw190', rname == 'head-on']); pg.wait_for_timeout(650 if rname == 'head-on' else 700); pos = pg.evaluate("() => { const d = __dday, e = d.battle.enemies[0]; if (!e) return 'gone'; const v = new d.camera.position.constructor(...e.p).project(d.camera); return [Math.round(v.x * 100) / 100, Math.round(v.y * 100) / 100, Math.round(Math.hypot(...e.p)), e.state]; }"); print(sname, rname, pos)
            f = OUT.with_name(f'{OUT.stem}-{sname}-{rname}.png'); best = (-1, None); pg.evaluate('__dday.combat.hideGlow = false'); wait_flash = None
            for attempt in range(3):   # lightning flashes wash a frame out: the best of three frames counts, the plane is there for all of them
                pos = pg.evaluate("() => { const d = __dday, e = d.battle.enemies[0]; if (!e) return pos0; const v = new d.camera.position.constructor(...e.p).project(d.camera); return [v.x, v.y]; }".replace('pos0', 'null')) or pos
                pg.screenshot(path=str(f)); im = Image.open(f).convert('RGB'); W, H = im.size
                pg.evaluate('__dday.combat.hideGlow = true'); pg.wait_for_timeout(250); pg.screenshot(path=str(f.with_name(f.stem + '-bare.png'))); bare = Image.open(f.with_name(f.stem + '-bare.png')).convert('RGB'); pg.evaluate('__dday.combat.hideGlow = false')
                c = contrast(bare, pos, W, H, 80 if rname == 'close' else 52 if rname == 'near' else 28)   # a near plane is big: a bigger box   # the aircraft itself, glow hidden
                if c is not None and c > best[0]: best = (c, im.copy())
                if c is not None and c >= 0.6: break
                pg.wait_for_timeout(500)
            im = best[1] or im; W, H = im.size; cx = int((pos[0] + 1) / 2 * W); cy = int((1 - pos[1]) / 2 * H); cx = min(max(cx, 260), W - 260); cy = min(max(cy, 170), H - 170); results.append((sname, rname, best[0] if best[1] is not None else None)); tiles.append(im.crop((cx - 260, cy - 170, cx + 260, cy + 170)).resize((563, 368)))
    b.close()
sheet = Image.new('RGB', (563 * 5, 368 * 3))
for i, im in enumerate(tiles): sheet.paste(im, ((i % 5) * 563, (i // 5) * 368))
import subprocess
from PIL import ImageDraw
rev = subprocess.run(['git', 'rev-parse', '--short', 'HEAD'], capture_output=True, text=True, cwd=str(ROOT)).stdout.strip()
dirty = bool(subprocess.run(['git', 'status', '--porcelain', 'dday/js'], capture_output=True, text=True, cwd=str(ROOT)).stdout.strip())
ImageDraw.Draw(sheet).text((8, 6), f'D-Day {rev}{"+uncommitted js" if dirty else ""}  {query or "default look"}', fill=(255, 255, 255))
sheet.save(OUT); print('wrote', OUT, rev, 'dirty' if dirty else 'clean')

for sname, rname, c in results: print('contrast', sname, rname, c)
MIN = 0.6   # the aircraft only (exhaust glow hidden; its cold outline counts as part of the aircraft) against the 40 px around it
bad = [(a, b, c) for a, b, c in results if c is None or c < MIN]
print('ok  ' if not bad else 'FAIL', f'every tile has a plane standing out by at least {MIN} background steps with the glow hidden', bad)
sys.exit(1 if bad else 0)
