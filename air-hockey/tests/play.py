# py -3 air-hockey/tests/play.py  (headless system Chrome; one browser at a time)
import sys, re, os, urllib.request; sys.path.insert(0, os.path.dirname(__file__))
from _common import *
from playwright.sync_api import sync_playwright
fails = []
def ok(c, m):
    print(('ok   ' if c else 'FAIL ') + m); (None if c else fails.append(m))
srv, port = serve(); BASE = f'http://127.0.0.1:{port}/air-hockey/index.html'
def page(b, w, h, touch=False, perms=None, fake_cam=False):
    c = b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, device_scale_factor=1, permissions=perms or [])
    p = c.new_page(); errs = []; p.errs = errs
    p.on('pageerror', lambda e: errs.append(str(e)[:200])); p.on('console', lambda m: errs.append(m.text[:200]) if m.type == 'error' and '404' not in m.text else None)
    return c, p
def ready(p, q):
    p.goto(f'{BASE}?{q}'); p.wait_for_function('window.__ahReady', timeout=30000)

# 0) every glb / image / sound the manifest names exists (200)
src = open(os.path.join(ROOT, 'air-hockey', 'assets.js'), encoding='utf8').read()
urls = sorted(set(re.findall(r"'((?:models|art)/[^']+)'", src))) + ['art/arena-low.webp', 'art/pinhole-low.webp', 'sfx/sfx.json', 'howto.txt', 'fonts/PixelOperator-Bold.ttf', 'ui/plate.svg', 'ui/ring.svg']
bad = [u for u in urls if urllib.request.urlopen(f'http://127.0.0.1:{port}/air-hockey/{u}').status != 200]
ok(not bad and len(urls) > 20, f'manifest urls all 200 ({len(urls)} files)')

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=CHROME, args=ARGS)
    # 1) PC 1280x720: 1 keyboard human + 3 bots
    c, p = page(b, 1280, 720); ready(p, 'seed=5'); p.wait_for_timeout(300)
    ok(p.is_visible('#cover') and p.inner_text('#how').count('?') >= 3, 'cover shows the how-to card')
    p.click('#m1'); p.wait_for_timeout(400)
    ok(p.evaluate('window.__ah.mode') == 'one' and p.evaluate('window.__ah.human()') == [True, False, False, False], 'PC: 1 keyboard human + 3 bots')
    u0 = p.evaluate('window.__ah.S.pads[0].u'); p.keyboard.down('ArrowRight'); p.wait_for_timeout(500); p.keyboard.up('ArrowRight')
    ok(p.evaluate('window.__ah.S.pads[0].u') > u0 + 5, 'keyboard moves seat 1 paddle')
    ok(p.evaluate('window.__ah.S.pads[1].tu !== undefined'), 'bots run the other seats')
    p.wait_for_timeout(2500)   # life pips: HUD pips have size and a loaded picture; the 3D seat plates have lit pip pixels (canvas readback)
    pv = p.evaluate("""async () => { const out = []; for (let s = 0; s < 4; s++) { const el = document.querySelectorAll('.seat')[s], ii = [...el.querySelectorAll('.pips i:not(.off)')]; const bg = ii[0] ? getComputedStyle(ii[0]).backgroundImage : ''; const im = new Image(); im.src = bg.replace(/^url\\(["']?|["']?\\)$/g, ''); let loaded = false; try { await im.decode(); loaded = im.naturalWidth > 0; } catch (e) {}
        const b = window.__L.board[s], d = b.cv.getContext('2d').getImageData(36, 100, 8, 8).data; let lit = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 150) lit++;
        out.push({ n: ii.length, w: ii[0] ? ii[0].getBoundingClientRect().width : 0, loaded, lit, lives: window.__ah.S.lives[s] }); } return out; }""")
    ok(all(v['n'] == v['lives'] and v['n'] > 0 and v['w'] > 4 and v['loaded'] for v in pv), 'life pips visible on the HUD plates (non-zero size, picture loaded) ' + str(pv[0]))
    ok(all(v['lit'] > 10 for v in pv if v['lives'] > 0), '3D seat plates have lit life pips (canvas readback) ' + str([v['lit'] for v in pv]))
    ok(p.evaluate('window.__ah.fast(20) > 5') , 'match runs')
    ok(not p.errs, 'PC: no page errors ' + str(p.errs[:2])); c.close()
    # 2) attract: bots only, to the end
    c, p = page(b, 1280, 720); ready(p, 'seed=7&mute=1'); p.click('#mb'); p.wait_for_timeout(300)
    ok(p.evaluate('window.__ah.human()') == [False] * 4, 'attract has no humans')
    p.evaluate('window.__ah.fast(400)'); p.wait_for_timeout(400)
    ok(p.evaluate('window.__ahDone === true') and p.is_visible('#over'), 'attract match runs to the end and shows the result')
    ok(not p.errs, 'attract: 0 page errors ' + str(p.errs[:2])); c.close()
    # 2b) 12-22: HUD seat names are never truncated (full name, no ellipsis, nothing wider than its box; incl. a GHOST seat) and the results screen is plates with 4 rows, at PC / portrait / landscape
    for (w, h, name, touch) in [(1280, 720, 'PC', False), (412, 915, 'portrait', True), (915, 412, 'landscape', True)]:
        c, p = page(b, w, h, touch=touch); ready(p, 'seed=9&mute=1'); p.tap('#m1') if touch else p.click('#m1'); p.wait_for_timeout(500)
        p.evaluate("() => { const A = window.__ah; let n = 0; while (A.S.alive.every(Boolean) && n++ < 9000) A.fast(0.1); A.fast(0.05); }"); p.wait_for_timeout(300)
        hv = p.evaluate("() => [...document.querySelectorAll('.seat b')].map(b => ({ t: b.textContent, ell: getComputedStyle(b).textOverflow, sw: b.scrollWidth, cw: b.clientWidth, sh: b.scrollHeight, ch: b.clientHeight, fs: parseFloat(getComputedStyle(b).fontSize) }))")
        ok(all(v['ell'] != 'ellipsis' and v['sw'] <= v['cw'] and v['sh'] <= v['ch'] + 1 and v['fs'] >= 8 for v in hv) and any(v['t'].startswith('GHOST') for v in hv), f'{name}: HUD names not truncated (no ellipsis, scrollWidth <= clientWidth, one GHOST seat) ' + str([(v['t'], v['sw'], v['cw'], round(v['fs'])) for v in hv]))
        p.evaluate("() => { const A = window.__ah; let n = 0; while (!window.__ahDone && n++ < 9000) A.fast(0.2); }"); p.wait_for_timeout(300)
        ov = p.evaluate("""() => { const o = document.getElementById('over'), r = [...o.querySelectorAll('#rows .rw')], bt = [...o.querySelectorAll('button')].map(x => x.getBoundingClientRect()), vis = (e) => { const q = e.getBoundingClientRect(); return q.width > 0 && q.top >= 0 && q.bottom <= innerHeight && q.left >= 0 && q.right <= innerWidth; };
            return { hid: o.hidden, rows: r.length, allvis: r.every(vis) && vis(document.getElementById('owin')) && [...o.querySelectorAll('button')].every(vis), sh: o.scrollHeight, ch: o.clientHeight, bw: bt.map(q => [Math.round(q.width), Math.round(q.height)]), nm: [...o.querySelectorAll('.nm')].every(e => e.scrollWidth <= e.clientWidth), win: document.getElementById('otitle').textContent,
              img: r.every(e => getComputedStyle(e).borderImageSource.includes('ui/row-')) && getComputedStyle(document.getElementById('owin')).borderImageSource.includes('banner.svg') }; }""")
        ok(not ov['hid'] and ov['rows'] == 4 and ov['allvis'] and ov['img'], f"{name}: results = banner plate + 4 row plates, all inside the viewport ({ov['win']})")
        ok(ov['sh'] <= ov['ch'] + 1 and ov['nm'], f"{name}: results fit without scrolling and no name is clipped (scroll {ov['sh']}/{ov['ch']})")
        ok(all(x[0] >= 56 and x[1] >= 56 for x in ov['bw']) and len(ov['bw']) == 2, f"{name}: PLAY AGAIN + MENU plates >= 56 px {ov['bw']}")
        ok(not p.errs, f'{name}: 0 page errors ' + str(p.errs[:2])); c.close()
    # 2c) 12-22 pass 8: (a) a hit flash on the yellow seat never burns to white; (b) FREEZE plates: big target name, still >= 56 px; (c) 2-line seat names never overlap pips and points
    import io
    from _hit import force_hit, white_frac
    for (w, h, touch, q) in [(1280, 720, False, ''), (915, 412, True, ''), (412, 915, True, ''), (1280, 720, False, 'tier=2')]:
        c, p = page(b, w, h, touch=touch); ready(p, 'seed=5&mute=1&' + q); p.tap('#m1') if touch else p.click('#m1'); p.wait_for_timeout(800); p.evaluate('window.__ah.fast(1)'); worst = 0
        for n in (1, 3, 6):     # 1, 3 and 6 full-power hits at the same spot, one frame later
            cx = force_hit(p, 2, n); p.wait_for_timeout(60); fr, _ = white_frac(p.screenshot(), cx['x'], cx['y']); worst = max(worst, fr); p.wait_for_timeout(700)
        ok(worst < 0.02, f"hit flash on the yellow seat ({w}x{h} {q or 'default'}): worst {worst*100:.1f}% pure-white pixels in the 60 px box around the mallet (< 2%)")
        c.close()
    NAMES = "() => { const A = window.__ah; ['Alexandria Bartholomew', 'Maximiliano Fernandez', 'Bartholomew Jones', 'Wilhelmina Parker'].forEach((n, i) => { A.names[i] = n; }); A.fast(0.05); const R = (e) => e.getBoundingClientRect();"
    for (w, h) in [(915, 412), (844, 390), (667, 375), (412, 915)]:
        c, p = page(b, w, h, touch=True); ready(p, 'seed=5&mute=1'); p.tap('#m1'); p.wait_for_timeout(600)
        fz = p.evaluate(NAMES + " return [...document.querySelectorAll('#fz button')].map(b => { const i = b.querySelector('i'), q = R(b); return { w: q.width, h: q.height, fs: parseFloat(getComputedStyle(i).fontSize), sw: i.scrollWidth, bw: b.clientWidth, t: i.textContent }; }); }")
        land = w > h; need = (15 if fz[0]['h'] >= 60 else 14) if land else 14
        ok(len(fz) == 3 and all(f['fs'] >= need and f['h'] >= 56 and f['w'] >= 56 for f in fz), f"{w}x{h}: FREEZE plates >= 56 px, target-name font >= {need} px ({[(f['t'], f['fs'], int(f['w']), int(f['h'])) for f in fz]})")
        ok(all(f['sw'] <= f['w'] - 4 for f in fz), f"{w}x{h}: FREEZE target names fit inside their plate ({[(f['sw'], int(f['w'])) for f in fz]})")
        if land:
            sv = p.evaluate(NAMES + " return [...document.querySelectorAll('.seat')].map(e => { const p = [...e.querySelectorAll('.pips i')], t = e.querySelector('.pt'), nb = e.querySelector('b'); const L = R(p[p.length - 1]), T = R(t), N = R(nb); const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; return { nl: Math.round(nb.scrollHeight / parseFloat(getComputedStyle(nb).lineHeight)), pt: hit(L, T), np: p.some(i => hit(R(i), T)), nm: hit(N, T) || p.some(i => hit(R(i), N)), tt: t.textContent, vis: T.width > 0 && T.bottom <= innerHeight }; }); }")
            ok(len(sv) == 4 and all(v['nl'] >= 2 for v in sv) and not any(v['pt'] or v['np'] or v['nm'] for v in sv) and all(v['vis'] for v in sv), f"{w}x{h}: 4 seats with 2-line names: points/pips/name boxes never overlap ({[(v['nl'], v['pt'], v['np'], v['nm']) for v in sv]})")
        ok(not p.errs, f'{w}x{h}: 0 page errors ' + str(p.errs[:2])); c.close()
    # 3) phones: touch emulation at both orientations, real touch events on the pad
    for (w, h, name) in [(412, 915, 'portrait'), (915, 412, 'landscape')]:
        c, p = page(b, w, h, touch=True); ready(p, 'seed=9&mute=1'); p.touchscreen.tap(w // 2, h // 2 if False else int(p.locator('#m1').bounding_box()['y'] + 20)) if False else p.tap('#m1'); p.wait_for_timeout(500)
        ok(p.evaluate('window.__ah.mode') == 'one' and p.is_visible('#pad'), f'{name}: one-phone start, pad visible')
        # landscape: pad 180 px lets the table reach ~67% of the screen; usable-size floors asserted separately (ring, FREEZE buttons, finger area)
        r = p.locator('#pad').bounding_box(); ok(r['width'] >= (180 if name == 'landscape' else 200) and r['height'] >= 200, f"{name}: pad is big ({int(r['width'])}x{int(r['height'])})")
        rr = p.locator('#pad .ring').bounding_box(); fb = [p.locator(f'#fz button >> nth={i}').bounding_box() for i in range(3)]
        ok(rr['width'] >= 160 and rr['height'] >= 160, f"{name}: seat ring >= 160x160 ({int(rr['width'])}x{int(rr['height'])})")
        ok(all(q['width'] >= 56 and q['height'] >= 56 for q in fb), f"{name}: 3 FREEZE buttons >= 56 px ({[(int(q['width']), int(q['height'])) for q in fb]})")
        ok(r['width'] >= 160 and r['height'] >= 160, f"{name}: finger target area >= 160x160 ({int(r['width'])}x{int(r['height'])})")
        cdp = c.new_cdp_session(p)
        def tch(t, x, y): cdp.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [{'x': x, 'y': y}] if t != 'touchEnd' else []})
        tch('touchStart', r['x'] + 20, r['y'] + r['height'] - 20); p.wait_for_timeout(120); tch('touchMove', r['x'] + r['width'] - 20, r['y'] + r['height'] - 20)
        p.wait_for_timeout(80); t = p.evaluate('window.__ah.inp[0]'); ok(t is not None and t['x'] > 80, f"{name}: touch drag far right -> target x {t and round(t['x'])} (no smoothing: target = finger)")
        p.wait_for_timeout(700); ok(p.evaluate('window.__ah.S.pads[0].u') > 70, f"{name}: paddle follows the finger")
        tch('touchMove', r['x'] + 20, r['y'] + 20); p.wait_for_timeout(80); t = p.evaluate('window.__ah.inp[0]'); v = p.evaluate('window.__ah.S.R.zone')
        ok(t['y'] <= v + 0.01 and t['x'] < 20, f"{name}: finger at far top-left is clamped to own side (target y {t['y']:.1f} <= zone {v})"); tch('touchEnd', 0, 0)
        ok(not p.errs, f'{name}: 0 page errors ' + str(p.errs[:2])); c.close()
    for (w, h) in [(844, 390), (667, 375)]:   # smaller landscape phones: the same usable-size floors
        c, p = page(b, w, h, touch=True); ready(p, 'seed=9&mute=1'); p.tap('#m1'); p.wait_for_timeout(500)
        r = p.locator('#pad').bounding_box(); rr = p.locator('#pad .ring').bounding_box(); fb = [p.locator(f'#fz button >> nth={i}').bounding_box() for i in range(3)]
        ok(r['width'] >= 160 and r['height'] >= 160 and rr['width'] >= 160 and all(q['width'] >= 56 and q['height'] >= 56 for q in fb), f"{w}x{h}: pad {int(r['width'])}x{int(r['height'])}, ring {int(rr['width'])}, FREEZE {[int(q['width']) for q in fb]} meet the floors"); c.close()
    # 4) phone pad relay path with a fake relay host script (never the real relay)
    c, p = page(b, 1280, 720); ready(p, f'seed=4&mute=1&relay=http://127.0.0.1:{port}/air-hockey/tests/fakerelay'); p.click('#mp'); p.wait_for_selector('#join:not([hidden])', timeout=5000)
    ok(p.inner_text('#code') == 'TEST', 'phones: join code shown'); p.click('#who'); p.click('#jgo'); p.wait_for_timeout(300)
    p.evaluate('window.__fakePad.axes[0]=1'); u0 = p.evaluate('window.__ah.S.pads[1].u'); p.wait_for_timeout(600)
    ok(p.evaluate('window.__ah.human()')[1] and p.evaluate('window.__ah.S.pads[1].u') != u0, 'fake phone pad a[0] moves seat 2')
    p.evaluate('window.__fakePad.axes[0]=0; window.__fakePad.buttons[0].pressed=true'); p.wait_for_timeout(200)
    ok(p.evaluate('window.__ah.S.picks[1]') >= 0, 'phone button picks a freeze target'); ok(not p.errs, 'phones: 0 page errors ' + str(p.errs[:2])); c.close()
    b.close()
    # 5) camera with a fake camera stream (the page uses fake landmarks; the browser flags prove getUserMedia works with the fake device)
    b = pw.chromium.launch(executable_path=CHROME, args=ARGS + ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'])
    c, p = page(b, 412, 915, touch=True, perms=['camera']); p.add_init_script("""
      window.__hand = [0.7, 0.4]; const XS = 0.5, S = 0.07;
      window.__pose = (now) => { const st = window.__setup, spec = { x: XS, y: 0.42, s: S };
        if (st && st.step === 'test' && st.tests[0] && !st.tests[0].done) { const m = st.tests[0].move.id, T = now / 1000;
          if (m === 'raise') { spec.lw = [XS - 0.08, 0.2]; spec.rw = [XS + 0.08, 0.2]; } if (m === 'left') spec.lw = [XS - 0.2, 0.5]; if (m === 'right') spec.rw = [XS + 0.2, 0.5];
          if (m === 'swing') { spec.rw = [XS + 0.1, 0.25 + 0.4 * (0.5 + 0.5 * Math.sin(T * 14))]; spec.lw = [XS - 0.1, 0.6]; } }
        else spec.rw = window.__hand; return [spec]; };""")
    ready(p, 'seed=6&fake=1&mute=1'); cam_ok = p.evaluate("navigator.mediaDevices.getUserMedia({video:true}).then(s=>s.getTracks().length>0).catch(()=>false)")
    ok(cam_ok, 'Chromium fake camera device available'); p.tap('#mc')
    p.wait_for_function("window.__setup && (window.__setup.step==='place'||window.__setup.step==='allow')", timeout=5000)
    if p.evaluate("window.__setup.step==='allow'"): p.click('#cs-go'); p.wait_for_timeout(300)
    p.click('#cs-go'); p.wait_for_function("window.__setup.step==='test'", timeout=10000); p.wait_for_function("window.__setup.step==='ready'", timeout=60000); p.click('#cs-go'); p.wait_for_timeout(500)
    ok(p.evaluate('window.__ah.mode') == 'camera' and p.evaluate('window.__ah.S.pads[0].mag'), 'camera: match starts, seat 1 has the magnetic paddle')
    p.evaluate('window.__hand=[0.85,0.4]'); p.wait_for_timeout(1200); ur = p.evaluate('window.__ah.S.pads[0].u'); p.evaluate('window.__hand=[0.2,0.4]'); p.wait_for_timeout(1200); ul = p.evaluate('window.__ah.S.pads[0].u')
    ok(ur > ul + 15, f'camera: hand position steers the paddle (right u={ur:.0f} left u={ul:.0f})')
    ok(not p.errs, 'camera: 0 page errors ' + str(p.errs[:2])); c.close(); b.close()
    # 6) camera denied -> falls back cleanly to the cover
    b = pw.chromium.launch(executable_path=CHROME, args=ARGS)
    c, p = page(b, 412, 915, touch=True); ready(p, 'seed=6&mute=1'); p.tap('#mc'); p.wait_for_function("window.__setup", timeout=5000)
    if p.evaluate("window.__setup.step==='allow'"): p.click('#cs-go'); p.wait_for_timeout(1500)
    ok(p.is_visible('#cs'), 'camera denied: setup stays up with a message'); txt = p.inner_text('#cs p'); ok(len(txt) > 10, 'camera denied: says why (' + txt[:50] + ')')
    p.click('#cs-alt'); p.wait_for_timeout(300); ok(p.is_visible('#cover') and p.inner_text('#msg') != '', 'camera denied: back to the cover with a hint')
    p.tap('#m1'); p.wait_for_timeout(400); ok(p.evaluate('window.__ah.mode') == 'one', 'camera denied: 1 PLAYER still starts'); ok(not p.errs, 'denied: 0 page errors ' + str(p.errs[:2])); c.close(); b.close()
print('\nFAILED: ' + '; '.join(fails) if fails else '\nALL PASS'); sys.exit(1 if fails else 0)
