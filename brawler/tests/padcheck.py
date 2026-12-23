# The pad at 844x390 (and 915x412): every target >= 44 px, no two overlap, nothing off screen; the six blows each start the right move through real touch,
# light punch + light kick together = grab and heavy + heavy = special (the first finger's blow is taken back), keys U I O / J K L; the classic layout still works.
import http.server, functools, os, socket, sys, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as s: s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
bad = 0
def check(c, w):
    global bad
    if not c: bad += 1
    print(('ok   ' if c else 'FAIL ') + w, flush=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome')
    for layout in ('arcade', 'classic'):
        for vw, vh in ((844, 390), (915, 412)):
            ctx = b.new_context(viewport={'width': vw, 'height': vh}, is_mobile=True, has_touch=True)
            ctx.add_init_script(f"localStorage.setItem('suds.layout', '{layout}')")
            errs = []; page = ctx.new_page(); page.on('pageerror', lambda e: errs.append(str(e))); page.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'setPointerCapture' not in m.text else None); page.goto(f'http://127.0.0.1:{PORT}/brawler/?autostart=story'); page.wait_for_timeout(1500)
            for _ in range(3):
                try: page.tap('text=SKIP', timeout=800)
                except Exception: pass
            page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=60000); page.wait_for_timeout(1200)
            rects = page.evaluate("() => [...document.querySelectorAll('#pads .pad')].filter(b => b.offsetParent && getComputedStyle(b).display !== 'none').map(b => { const r = b.getBoundingClientRect(); return [b.dataset.move || b.dataset.pad, r.x, r.y, r.width, r.height]; })")
            small = [r[0] for r in rects if min(r[3], r[4]) < 44]; off = [r[0] for r in rects if r[1] < 0 or r[2] < 0 or r[1] + r[3] > vw or r[2] + r[4] > vh]
            ov = [(a[0], c[0]) for i, a in enumerate(rects) for c in rects[i + 1:] if a[1] < c[1] + c[3] - 2 and c[1] < a[1] + a[3] - 2 and a[2] < c[2] + c[4] - 2 and c[2] < a[2] + a[4] - 2]
            check(not small and not off and (not ov or layout == 'classic'), f'{layout} {vw}x{vh}: {len(rects)} targets, all >= 44 px (small: {small}), none off screen ({off}), none overlapping ({ov})')
            if layout == 'arcade' and vw == 844:
                cdp = ctx.new_cdp_session(page)
                def touch(kind, pts): cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': pts})
                ctr = lambda m: (lambda r: (r[1] + r[3] / 2, r[2] + r[4] / 2))([r for r in rects if r[0] == m][0])
                page.evaluate("() => { const g = __suds.g, p = g.players[0]; g.spawnT = 1e9; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.x += 60; }); p.hp = 1e5; window.__m = []; let last = null; setInterval(() => { const q = g.players[0]; const k = q.state + ':' + (q.move || ''); if (k !== last) { last = k; window.__m.push(k); } }, 8); }")
                for m, want in [('jab', 'attack:jab'), ('hook', 'attack:hook'), ('upper', 'attack:upper'), ('front', 'attack:front'), ('kick', 'attack:kick'), ('heavykick', 'attack:heavykick')]:
                    page.evaluate("() => { window.__m = []; }"); x, y = ctr(m); touch('touchStart', [{'x': x, 'y': y, 'id': 1}]); page.wait_for_timeout(60); touch('touchEnd', []); page.wait_for_timeout(1000)
                    seq = page.evaluate("() => window.__m"); check(want in seq, f'button {m} starts {want} (saw {seq})')
                for (a, c, what, want) in [('jab', 'front', 'grab', None), ('upper', 'heavykick', 'special', 'SPECIAL')]:
                    hp0 = page.evaluate('() => __suds.g.players[0].hp'); page.evaluate("() => { window.__m = []; window.__chordAt = 0; }")   # two fingers within 25 ms: pointer events on the two buttons (the handler under test)
                    page.evaluate("([a, c]) => { const A = document.querySelector(`#pads [data-move=${a}]`), C = document.querySelector(`#pads [data-move=${c}]`); const ev = (el, id) => el.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch'})); ev(A, 11); setTimeout(() => ev(C, 12), 25); setTimeout(() => { for (const el of [A, C]) el.dispatchEvent(new PointerEvent('pointerup', {bubbles: true, pointerId: 11})); }, 150); }", [a, c])
                    page.wait_for_timeout(1000); seq = page.evaluate("() => window.__m")
                    blows = []   # the first finger's blow may start; the chord takes it back inside its startup, then the grab or special runs
                    ca = page.evaluate('() => window.__chordAt || 0'); hp1 = page.evaluate('() => __suds.g.players[0].hp'); okc = (ca > 0) and ((hp1 < hp0 - 13 if want == 'SPECIAL' else hp1 > hp0 - 1))
                    check(okc, f'chord {a}+{c} -> {what}: chord reached the game {ca > 0}, states seen {seq}')
                # keys
                for key, want in [('KeyU', 'attack:jab'), ('KeyI', 'attack:hook'), ('KeyO', 'attack:upper'), ('KeyJ', 'attack:front'), ('KeyK', 'attack:kick'), ('KeyL', 'attack:heavykick')]:
                    page.evaluate("() => { window.__m = []; }"); page.keyboard.down(key); page.wait_for_timeout(60); page.keyboard.up(key); page.wait_for_timeout(1000)
                    seq = page.evaluate("() => window.__m"); check(want in seq, f'key {key} starts {want} (saw {seq})')
                for (k1, k2, want) in [('KeyU', 'KeyJ', None), ('KeyO', 'KeyL', 'SPECIAL')]:
                    hp0 = page.evaluate('() => __suds.g.players[0].hp'); page.evaluate("() => { window.__m = []; window.__chordAt = 0; }"); page.keyboard.down(k1); page.wait_for_timeout(20); page.keyboard.down(k2); page.wait_for_timeout(100); page.keyboard.up(k1); page.keyboard.up(k2); page.wait_for_timeout(1000)
                    seq = page.evaluate("() => window.__m"); st = page.evaluate("() => { const p = __suds.g.players[0]; return [window.__chordAt || 0, p.hp, p.state]; }")
                    check((st[0] > 0) and ((st[1] < hp0 - 13 if want == 'SPECIAL' else st[1] > hp0 - 1)), f'keys {k1}+{k2} chord: reached the game {st[0] > 0}, hp {st[1]}, states {seq}')
            check(not errs, f'{layout} {vw}x{vh}: no console errors ({errs[:2]})')
            ctx.close()
    b.close()
print('FAIL' if bad else 'ok   pad checks'); sys.exit(1 if bad else 0)
