# FEEL TEST for the claw's skill grab (BURNDOWN 33): plays a full grab (zoom, mash, wheel, lift) with REAL touch taps on a phone (portrait + landscape) and
# Space / clicks on PC, takes a frame every ~150 ms, and writes ONE contact sheet per device. Also checks the thumb dome size/reach, taps fire once, no overlap.
#   py -3 arcade/tests/claw-feel.py [outdir]      (sheets: claw-skill-{pc,phone,phone-landscape}-sheet.png)
import functools, http.server, io, pathlib, socketserver, sys, threading, time
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'C:/Users/r_jay/.claude/games-polish/for-rj'); OUT.mkdir(parents=True, exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, r, c): pass
srv = S(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_address[1]}/arcade/play3d/claw/index.html'
bad = []
def ok(c, m):
    print(('ok   ' if c else 'FAIL ') + m, flush=True)
    if not c: bad.append(m)
INIT = "localStorage.setItem('anchor-arcade-tokens-v1','9')"
HOOK = """window.__ev=[];for(const t of ['touchstart','pointerdown','click','mousedown']) addEventListener(t,e=>__ev.push([t,e.timeStamp,e.target.id||e.target.tagName]),true)"""
def sheet(frames, path, cols, tw):
    th = int(tw * frames[0][0].height / frames[0][0].width); rows = (len(frames) + cols - 1) // cols
    img = Image.new('RGB', (cols * tw, rows * (th + 14)), (12, 8, 24)); d = ImageDraw.Draw(img)
    for i, (f, lab) in enumerate(frames):
        x, y = (i % cols) * tw, (i // cols) * (th + 14); img.paste(f.resize((tw, th), Image.LANCZOS), (x, y + 14)); d.text((x + 3, y + 1), lab, fill=(255, 220, 120))
    img.save(path); print('sheet', path, img.size)
def play(br, tag, w, h, touch, win_try):
    c = br.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, device_scale_factor=1); c.add_init_script(INIT)
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    pg.goto(URL); pg.wait_for_function('window.__claw && window.__claw.api', timeout=60000); pg.wait_for_timeout(1200); pg.evaluate(HOOK)
    pg.evaluate("window.__claw.seed = 21")
    box = pg.evaluate("(()=>{const r=document.querySelector('#drop').getBoundingClientRect();return [r.x,r.y,r.width,r.height]})()"); cx, cy = box[0] + box[2] / 2, box[1] + box[3] / 2
    ok(box[2] >= 64 and box[3] >= 64, f'{tag}: thumb button {box[2]:.0f}x{box[3]:.0f} px (>= 64)')
    if touch: ok(box[0] + box[2] / 2 > w * 0.55 and box[1] + box[3] <= h, f'{tag}: thumb button sits at the right, inside the screen')
    tap = (lambda: pg.touchscreen.tap(cx, cy)) if touch else (lambda: pg.keyboard.press('Space'))
    pg.evaluate("(()=>{const a=__claw.api,q=a.prizes.find(p=>p.p.id==='bear');a.set(q.b.position.x,q.b.position.z)})()")
    tok0 = pg.evaluate("+localStorage.getItem('anchor-arcade-tokens-v1')")
    frames = []; t0 = time.time(); st = lambda: pg.evaluate("__claw.state")
    def shot(lab):
        im = Image.open(io.BytesIO(pg.screenshot(type='jpeg', quality=70))).convert('RGB'); frames.append((im, lab))
    if touch: tap()   # DROP
    else: pg.keyboard.press('Space')
    seen = []; mashed = 0; locked = False; lastS = None; pressed_wheel = False; done = False; zoomlab = 0
    while time.time() - t0 < 40 and not done:
        s = st()
        if s != lastS: seen.append(s); lastS = s
        info = pg.evaluate("(()=>{const k=__claw.api.sk;return k?{ph:k.phase,lv:k.level,tg:k.target,nd:k.needle,zc:k.zone.center,zw:k.zone.width,ar:k.armed,sp:k.d.speed,pr:k.presses,res:k.result}:null})()")
        if s == 'mash' and info and info['ph'] == 'mash':
            if touch: tap()
            elif mashed % 3 == 2: pg.mouse.click(w * 0.4, h * 0.3)   # PC: a click on the case counts too
            else: pg.keyboard.press('Space')
            mashed += 1
        elif s == 'wheel' and info and info['ar'] and not pressed_wheel:
            shot(f"{time.time() - t0:4.1f}s wheel"); info = pg.evaluate("(()=>{const k=__claw.api.sk;return {nd:k.needle,zc:k.zone.center,sp:k.d.speed}})()"); tr = time.time()
            aim = info['zc'] if win_try else (info['zc'] + 0.5) % 1   # where the needle should be when the press lands
            d = ((aim - info['nd']) % 1 + 1) % 1; wait = d / info['sp'] - (time.time() - tr) - 0.04   # 40 ms: the tap's own trip
            if wait < 0.05: wait += 1 / info['sp']
            time.sleep(wait); tap(); pressed_wheel = True; continue
        if s in ('mash', 'wheel', 'result', 'close', 'up') or (s == 'down' and len(frames) % 2 == 0): shot(f"{time.time() - t0:4.1f}s {s}" + (f" {info['lv']:.2f}/{info['tg']:.2f}" if info and s == 'mash' else ''))
        if s in ('up',) and len([1 for f in frames if 'up' in f[1]]) >= 6: done = True
        pg.wait_for_timeout(40)
    res = pg.evaluate("(()=>{const k=__claw.api.sk;return k?{res:k.result,pr:k.presses}:null})()")
    ev = pg.evaluate("__ev")
    ok('mash' in seen and 'wheel' in seen, f'{tag}: the grab went {" > ".join(seen)}')
    ok(res and res['res'] == ('win' if win_try else 'miss'), f"{tag}: {'perfect press' if win_try else 'bad press'} -> {res and res['res']}")
    ok(pg.evaluate("+localStorage.getItem('anchor-arcade-tokens-v1')") == tok0 - 1, f'{tag}: one fake token spent for the try')
    if touch:
        ts = [e for e in ev if e[0] == 'touchstart' and e[2] == 'drop']; pd = [e for e in ev if e[0] == 'pointerdown' and e[2] == 'drop']
        ok(len(ts) == len(pd) and len(pd) > 5, f'{tag}: {len(ts)} touches -> {len(pd)} pointerdowns on the button (one each)')
        ok(max([abs(p[1] - t[1]) for t, p in zip(ts, pd)] or [0]) < 60, f'{tag}: pointerdown follows touchstart within 60 ms (no 300 ms tap delay)')
        ok(res['pr'] <= len(pd), f"{tag}: the rules saw {res['pr']} presses for {len(pd)} pointerdowns (no double fire)")
    # layout at thumb size while the meters are up
    lay = None
    ok(not errs, f'{tag}: no page errors {errs[:2]}')
    pg.wait_for_timeout(300)
    c.close(); return frames
def layout(br, tag, w, h, touch):   # the meters up, in each phase: sizes, overlap
    c = br.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch); c.add_init_script(INIT); pg = c.new_page()
    pg.goto(URL); pg.wait_for_function('window.__claw && window.__claw.api', timeout=60000); pg.wait_for_timeout(1000)
    pg.evaluate("(()=>{const a=__claw.api,q=a.prizes.find(p=>p.p.id==='robot');a.set(q.b.position.x,q.b.position.z);a.drop()})()")
    pg.wait_for_function("__claw.state==='mash'", timeout=20000); pg.wait_for_timeout(300)
    R = "(q)=>{const e=document.querySelector(q);if(!e||e.closest('[hidden]'))return null;const r=e.getBoundingClientRect();return [r.x,r.y,r.right,r.bottom,parseFloat(getComputedStyle(e).fontSize)]}"
    bar, dome, say_, name = (pg.evaluate(R, q) for q in ('#sk-bar', '#drop', '#sk-say', '#sk-name'))
    ov = lambda a, b: a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]
    ok(bar is not None and bar[2] - bar[0] >= 250, f'{tag}: mash bar is {bar and bar[2]-bar[0]:.0f} px wide (>= 250)')
    ok(not ov(bar, dome), f'{tag}: mash bar does not overlap the thumb button'); ok(say_[4] >= 16 and name[4] >= 16, f'{tag}: meter text {say_[4]:.0f}/{name[4]:.0f} px (>= 16)')
    ok(bar[0] >= 0 and bar[2] <= w and bar[1] >= 0, f'{tag}: mash bar inside the screen')
    pg.evaluate("(()=>{const k=__claw.api.sk;k.level=k.target;k.press()})()")   # jump to the wheel
    pg.wait_for_function("__claw.state==='wheel'", timeout=5000); pg.wait_for_timeout(300)
    dial = pg.evaluate(R, '#sk-dial'); ok(dial and dial[2] - dial[0] >= 120, f'{tag}: wheel is {dial[2]-dial[0]:.0f} px across (>= 120)'); ok(not ov(dial, pg.evaluate(R, '#drop')), f'{tag}: wheel does not overlap the thumb button')
    ok(dial[0] >= 0 and dial[2] <= w and dial[1] >= 0, f'{tag}: wheel inside the screen')
    if w > h: ok(dial[0] > w * 0.5, f'{tag}: the wheel stays in the right column, the cabinet view is free')
    c.close()
def first_visit(br, tag, w, h, touch):   # empty storage: 3 FREE TOKENS shown, the pile spread, before the first grab
    c = br.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch); pg = c.new_page()
    pg.add_init_script("new MutationObserver(() => { const n = document.getElementById('note'); if (n) window.__note = n.textContent; }).observe(document, {childList: true, subtree: true})"); pg.goto(URL); pg.wait_for_function('window.__claw && window.__claw.api', timeout=60000); pg.wait_for_timeout(1500)
    ok(pg.evaluate("+localStorage.getItem('anchor-arcade-tokens-v1')") == 3, f'{tag}: first visit holds 3 free tokens')
    ok('FREE TOKENS' in pg.evaluate("window.__note || ''"), f'{tag}: FREE TOKENS plate shown under the sign')
    pg.screenshot(path=str(OUT / f'claw-first-visit-{tag}.png')); c.close()
with sync_playwright() as p:
    br = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'])
    first_visit(br, 'pc', 1280, 720, False); first_visit(br, 'phone', 412, 915, True)
    for tag, name, w, h, touch, cols, tw in (('pc', 'pc', 1280, 720, False, 6, 320), ('phone', 'phone', 412, 915, True, 8, 180), ('phone-landscape', 'phone-landscape', 915, 412, True, 6, 300)):
        layout(br, tag, w, h, touch)
        fr = play(br, tag, w, h, touch, True)
        if len(fr) > 36: step = len(fr) / 36; fr = [fr[int(i * step)] for i in range(36)]
        sheet(fr, OUT / f'claw-skill2-{name}-sheet.png', cols, tw)
    fr = play(br, 'phone-miss', 412, 915, True, False); 
    br.close()
print('claw-feel ok' if not bad else f'{len(bad)} failed'); sys.exit(1 if bad else 0)
