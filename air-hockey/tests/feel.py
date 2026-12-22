# Feel test: real touch events (CDP) on the phone pad / real keys on PC, frames every ~150 ms across a serve, a hit, a goal, a power-up pick and the end,
# one contact sheet per device in games-polish/for-rj/ (airhockey8-*: the 12-22 pass 8: hit glow cap, FREEZE names, HUD points row) + a 2x close-up of the table top. py -3 air-hockey/tests/feel.py
import sys, os, io; sys.path.insert(0, os.path.dirname(__file__))
from _common import *
from PIL import Image
from playwright.sync_api import sync_playwright
OUT = 'C:/Users/r_jay/.claude/games-polish/for-rj/'; os.makedirs(OUT, exist_ok=True)
srv, port = serve(); BASE = f'http://127.0.0.1:{port}/air-hockey/index.html?seed=11&mute=1'
DEV = [('pc', 1280, 720, False, 6, 320), ('phone', 412, 915, True, 8, 150), ('phone-landscape', 915, 412, True, 5, 300)]
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=CHROME, args=ARGS)
    for name, w, h, touch, cols, tw in DEV:
        c = b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, device_scale_factor=1); p = c.new_page(); errs = []
        p.on('pageerror', lambda e: errs.append(str(e)[:150])); p.goto(BASE); p.wait_for_function('window.__ahReady'); p.wait_for_timeout(600)
        p.screenshot(path=OUT + f'airhockey8-cover-{name}.png')
        cdp = c.new_cdp_session(p) if touch else None
        p.tap('#m1') if touch else p.click('#m1'); p.wait_for_timeout(300)
        frames = []; k = [0]
        def shot(): frames.append(Image.open(io.BytesIO(p.screenshot())).convert('RGB'))
        pad = p.locator('#pad').bounding_box() if touch else None
        def drive(i):   # wiggle the paddle left/right every few frames
            side = (i // 5) % 2
            if touch:
                x = pad['x'] + (30 if side else pad['width'] - 30); y = pad['y'] + pad['height'] * 0.5
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart' if i == 0 else 'touchMove', 'touchPoints': [{'x': x, 'y': y}]})
            else:
                p.keyboard.down('ArrowRight' if side else 'ArrowLeft'); p.keyboard.up('ArrowLeft' if side else 'ArrowRight')
        def capture(n, gap=150):
            for i in range(n): drive(k[0]); k[0] += 1; p.wait_for_timeout(gap); shot()
        capture(14)                                               # serve + early hits
        p.evaluate("""() => { const A = window.__ah, g0 = A.S.goals; let n = 0; while (A.S.goals === g0 && n++ < 8000) A.fast(0.05); }"""); capture(7)   # a goal
        p.evaluate("""() => { const A = window.__ah; let n = 0; while (!A.S.items.length && n++ < 4000) A.fast(0.1); const it = A.S.items[0]; if (it) { A.S.pucks.forEach(q => { q.x = it.x - 9; q.y = it.y; q.vx = 60; q.vy = 0; q.last = 0; }); } }"""); capture(9)   # a power-up appears and gets picked
        p.evaluate("""() => { const A = window.__ah; let n = 0; while (A.S.aliveList().length > 2 && n++ < 6000) A.fast(0.1); }"""); capture(4)
        p.evaluate("""() => { const A = window.__ah; let n = 0; while (!window.__ahDone && n++ < 6000) A.fast(0.2); }"""); p.wait_for_timeout(400); shot(); shot()
        if touch: cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        p.screenshot(path=OUT + f'airhockey8-results-{name}.png')
        rows = (len(frames) + cols - 1) // cols; th = int(tw * h / w); sheet = Image.new('RGB', (cols * tw, rows * th), (20, 14, 10))
        for i, f in enumerate(frames): sheet.paste(f.resize((tw, th)), ((i % cols) * tw, (i // cols) * th))
        sheet.save(OUT + f'airhockey8-{name}-sheet.png'); print(name, len(frames), 'frames', sheet.size, 'errors', errs[:3]); c.close()
    c = b.new_context(viewport={'width': 1280, 'height': 720}, device_scale_factor=2); p = c.new_page(); p.goto(BASE); p.wait_for_function('window.__ahReady'); p.click('#m1'); p.wait_for_timeout(500)
    p.evaluate("() => { const A = window.__ah; A.fast(9.5); }"); p.wait_for_timeout(700)
    im = Image.open(io.BytesIO(p.screenshot())).convert('RGB'); W, H = im.size; im.crop((int(W * 0.2), int(H * 0.14), int(W * 0.8), int(H * 0.86))).save(OUT + 'airhockey8-table-close.png'); c.close()
    from _hit import force_hit
    c = b.new_context(viewport={'width': 1280, 'height': 720}, device_scale_factor=2); p = c.new_page(); p.goto(BASE); p.wait_for_function('window.__ahReady'); p.click('#m1'); p.wait_for_timeout(600); p.evaluate('window.__ah.fast(1)')
    cx = force_hit(p, 2, 3); p.wait_for_timeout(60); im = Image.open(io.BytesIO(p.screenshot())).convert('RGB'); X, Y = int(cx['x'] * 2), int(cx['y'] * 2); im.crop((X - 300, Y - 220, X + 300, Y + 220)).save(OUT + 'airhockey8-hit-yellow.png'); c.close()
    c = b.new_context(viewport={'width': 915, 'height': 412}, has_touch=True, is_mobile=True, device_scale_factor=3); p = c.new_page(); p.goto(BASE); p.wait_for_function('window.__ahReady'); p.tap('#m1'); p.wait_for_timeout(700)
    p.evaluate("() => { const A = window.__ah; ['Alexandria Bartholomew', 'Maximiliano Fernandez', 'Bartholomew Jones', 'Wilhelmina Parker'].forEach((n, i) => { A.names[i] = n; }); A.fast(0.05); }"); p.wait_for_timeout(300)
    f = p.locator('#fz').bounding_box(); hd = p.locator('#hud').bounding_box(); im = Image.open(io.BytesIO(p.screenshot())).convert('RGB')
    a = im.crop((int((f['x'] - 6) * 3), int((f['y'] - 6) * 3), int((f['x'] + f['width'] + 6) * 3), int((f['y'] + f['height'] + 6) * 3))); h2 = im.crop((int(hd['x'] * 3), int(hd['y'] * 3), int((hd['x'] + hd['width']) * 3), int((hd['y'] + hd['height']) * 3)))
    sh = Image.new('RGB', (a.width + h2.width + 20, max(a.height, h2.height)), (20, 14, 10)); sh.paste(a, (0, 0)); sh.paste(h2, (a.width + 20, 0)); sh.save(OUT + 'airhockey8-freeze-plates.png'); c.close()
    b.close()
