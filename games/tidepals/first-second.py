# B31: the first second of Tide Pals must be a real picture of the pool (still-wide.webp / still-tall.webp, taken from the game), not a flat light-blue screen with buttons and no pool. The slow files (the volley sky, sea and models) are held back 2.5 s so the first
# second is the worst case. At 0.3 s and 1.0 s after the page was asked for: the screen shows more than a flat colour, and the swipe hint and the mute button wait for the pool;
# after the pool is built the hint and the mute button are there.
#   py -3 games/tidepals/first-second.py [screenshot-folder]
import functools, http.server, io, pathlib, socketserver, sys, threading, time
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
SHOTS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
    def do_GET(self):
        if '/volley/' in self.path: time.sleep(2.5)      # the slow files: the volley sky, sea and models arrive 2.5 s late (a slow phone)
        super().do_GET()
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, *a): pass
s = S(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=s.serve_forever, daemon=True).start()
bad = []
def ok(n, g, i=''):
    print(('ok   ' if g else 'FAIL ') + n, i)
    if not g: bad.append(n)
def colours(png):      # colours in the middle of the screen, where the pool is (a flat blue screen has 1 or 2)
    im = Image.open(io.BytesIO(png)).convert('RGB'); w, h = im.size
    a = np.asarray(im.crop((int(w * .3), int(h * .3), int(w * .7), int(h * .7)))) // 24
    return len(np.unique(a.reshape(-1, 3), axis=0))
VIS = "(()=>{const v=id=>{const e=document.getElementById(id);if(!e)return null;const c=getComputedStyle(e);return c.visibility!=='hidden'&&parseFloat(c.opacity)>0.05&&e.getBoundingClientRect().width>0};return {hint:v('hint'),mute:v('mute'),pool:!!window.__tp}})()"
VIS = "(()=>{const v=id=>{const e=document.getElementById(id);if(!e)return null;const c=getComputedStyle(e);return c.visibility!=='hidden'&&parseFloat(c.opacity)>0.05&&e.getBoundingClientRect().width>0};return {hint:v('hint'),mute:v('mute'),pool:!!window.__tp,first:!!window.__tpFirstFrame,still:!!document.getElementById('still')}})()"
RECT = "(()=>{const r=id=>{const e=document.getElementById(id);if(!e)return null;const b=e.getBoundingClientRect();return [b.left,b.top,b.width,b.height].map(Math.round)};return {c:r('c'),still:r('still')}})()"
HIDE = "(()=>{const st=document.createElement('style');st.id='tphide';st.textContent='#hint,#mute{visibility:hidden!important}';document.head.appendChild(st)})()"
def png_img(png): return Image.open(io.BytesIO(png)).convert('RGB')
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
    for W, H in ((844, 390), (667, 375), (390, 844)):
        ctx = b.new_context(viewport={'width': W, 'height': H}, has_touch=True, is_mobile=True, device_scale_factor=1)
        pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
        t0 = time.time(); pg.goto(f'http://127.0.0.1:{s.server_address[1]}/games/tidepals/index.html', wait_until='commit')
        out = {}
        for want in (0.3, 1.0):
            time.sleep(max(0, want - (time.time() - t0))); png = pg.screenshot(); out[want] = (colours(png), pg.evaluate(VIS))
            if SHOTS: (SHOTS / f'tidepals_{W}x{H}_{want}s.png').write_bytes(png)
        for want in (0.3, 1.0):
            n, vis = out[want]
            ok(f'{W}x{H} at {want} s the middle of the screen is a picture, the pool ({n} colours; a flat screen has fewer than 12)', n >= 12)
            ok(f'{W}x{H} at {want} s the swipe hint and the mute button wait for the pool (hint {vis["hint"]}, mute {vis["mute"]}, pool {vis["pool"]})', not vis['hint'] and not vis['mute'] and not vis['pool'])
        # the frame of the change: the still against the first live frame (buttons hidden in both), and no layout shift
        pg.evaluate(HIDE); still = png_img(pg.screenshot()); rect_before = pg.evaluate(RECT)
        pg.wait_for_function('window.__tpFirstFrame', timeout=30000); live = png_img(pg.screenshot()); rect_after = pg.evaluate(RECT)
        d = np.abs(np.asarray(still).astype(int) - np.asarray(live).astype(int)); mean = float(d.mean())
        if SHOTS: still.save(SHOTS / f'tidepals_{W}x{H}_still.png'); live.save(SHOTS / f'tidepals_{W}x{H}_firstlive.png')
        ok(f'{W}x{H} the frame of the change: mean pixel difference between the still and the first live frame is {mean:.1f} of 255 (needs under 20)', mean < 20)
        ok(f'{W}x{H} no layout shift: the live canvas rect {rect_before["c"]} equals the still rect {rect_before["still"]}', rect_before['c'] == rect_before['still'] == [0, 0, W, H])
        pg.evaluate("document.getElementById('tphide').remove()"); pg.wait_for_timeout(900); vis = pg.evaluate(VIS)
        if SHOTS: pg.screenshot(path=str(SHOTS / f'tidepals_{W}x{H}_ready.png'))
        ok(f'{W}x{H} once the pool is built the hint and the mute button are there, the still is gone ({vis})', bool(vis['hint']) and bool(vis['mute']) and not vis['still'])
        ok(f'{W}x{H} no page errors', not errs, errs[:2])
        ctx.close()
    b.close()
if bad: print('FAILED', bad); sys.exit(1)
print('PASS first-second')
