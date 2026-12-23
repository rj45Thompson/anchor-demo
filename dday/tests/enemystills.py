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
RANGES = [('far', 1500), ('mid', 700), ('near', 260)]
SET = """([t, r, kind]) => { const d = __dday, b = d.battle; b.t = t; b.wave = 99; b.damage = 0;
  const cam = d.camera, dir = new cam.position.constructor(); cam.getWorldDirection(dir);
  const right = new cam.position.constructor().crossVectors(dir, cam.up).normalize();
  const at = cam.position.clone().addScaledVector(dir, r).addScaledVector(right, r * 0.5).addScaledVector(cam.up, r * 0.14);   // a little right of the sight, so the glass does not hide it
  b.enemies.length = 0;
  b.enemies.push({id: 900 + r, kind, hp: 99, p: [at.x, at.y, at.z], v: [right.x * 40, right.y * 40, right.z * 40], out: [right.x * 40, right.y * 40, right.z * 40], state: 'away', passes: 9, aim: [0, 0, 0], t: 0, firing: false, ph: 1.3}); }"""
tiles = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    ctx = b.new_context(viewport={'width': 844, 'height': 390}, device_scale_factor=2, has_touch=True, is_mobile=True); ctx.add_init_script("localStorage['dday-18']='1'")
    pg = ctx.new_page(); pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?noclip&nocine&fixedres&{query}'); pg.wait_for_function('window.__dday', timeout=240000); pg.wait_for_timeout(1500)
    pg.evaluate('__dday.start()'); pg.wait_for_timeout(2500)
    pg.add_style_tag(content='.bandit, .arrow, #calls, #goal, #chatter, #officer, #stations, #gauges, #touch, #stName, #sight { visibility: hidden !important; }')
    for sname, t in SCENES:
        for rname, r in RANGES:
            pg.evaluate('__dday.aimAt(0, 0.35)'); pg.wait_for_timeout(900); pg.evaluate(SET, [t, r, 'fw190']); pg.wait_for_timeout(700); pos = pg.evaluate("() => { const d = __dday, e = d.battle.enemies[0]; if (!e) return 'gone'; const v = new d.camera.position.constructor(...e.p).project(d.camera); return [Math.round(v.x * 100) / 100, Math.round(v.y * 100) / 100, Math.round(Math.hypot(...e.p)), e.state]; }"); print(sname, rname, pos)
            f = OUT.with_name(f'{OUT.stem}-{sname}-{rname}.png'); pg.screenshot(path=str(f)); im = Image.open(f).convert('RGB'); W, H = im.size; cx = int((pos[0] + 1) / 2 * W); cy = int((1 - pos[1]) / 2 * H); cx = min(max(cx, 260), W - 260); cy = min(max(cy, 170), H - 170); tiles.append(im.crop((cx - 260, cy - 170, cx + 260, cy + 170)).resize((563, 368)))
    b.close()
sheet = Image.new('RGB', (563 * 3, 368 * 3))
for i, im in enumerate(tiles): sheet.paste(im, ((i % 3) * 563, (i // 3) * 368))
sheet.save(OUT); print('wrote', OUT)
