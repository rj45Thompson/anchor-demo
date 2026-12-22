# Frame-time per quality tier at phone size with 4x CPU throttle (CDP Emulation.setCPUThrottlingRate), median and p95 of rAF intervals over 6 s of a bots-only match.
# py -3 air-hockey/tests/frametime.py [throttle=4]     Also runs the automatic tier-down once (start tier 2, no forced tier) and prints the tier it settles on.
import sys, os, json; sys.path.insert(0, os.path.dirname(__file__))
from _common import *
from playwright.sync_api import sync_playwright
TH = float(sys.argv[1]) if len(sys.argv) > 1 else 4
srv, port = serve(); rows = []
JS = """async (ms) => { const a = []; let l = performance.now(); await new Promise(r => { const f = (n) => { a.push(n - l); l = n; if (n - window.__t0 < ms) requestAnimationFrame(f); else r(); }; window.__t0 = performance.now(); requestAnimationFrame(f); }); a.shift(); a.sort((x, y) => x - y); return { med: a[Math.floor(a.length / 2)], p95: a[Math.floor(a.length * 0.95)], n: a.length, fps: 1000 / (a.reduce((s, v) => s + v, 0) / a.length) }; }"""
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=CHROME, args=ARGS)
    def run(label, w, h, touch, q, thr, ms=6000, settle=1500):
        c = b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, device_scale_factor=2 if touch else 1); p = c.new_page(); cdp = c.new_cdp_session(p)
        p.goto(f'http://127.0.0.1:{port}/air-hockey/index.html?mute=1&seed=11&attract=1&{q}'); p.wait_for_function('window.__ahReady'); p.wait_for_timeout(settle)
        if thr > 1: cdp.send('Emulation.setCPUThrottlingRate', {'rate': thr})
        r = p.evaluate(JS, ms); r['tier'] = p.evaluate('window.__L.tier'); r['label'] = label; r['cpu'] = thr; rows.append(r); print(json.dumps({k: (round(v, 2) if isinstance(v, float) else v) for k, v in r.items()})); c.close()
    for t in (0, 1, 2): run(f'phone 412x915 dpr2 tier{t} throttle{TH}x', 412, 915, True, f'tier={t}', TH)
    for t in (0, 1, 2): run(f'phone 412x915 dpr2 tier{t} no throttle', 412, 915, True, f'tier={t}', 1)
    for t in (1, 2): run(f'pc 1280x720 tier{t} no throttle', 1280, 720, False, f'tier={t}', 1)
    run(f'phone AUTO from tier2 throttle{TH}x (final tier)', 412, 915, True, 'start=2', TH, ms=9000, settle=500)
    b.close()
json.dump(rows, open(os.path.join(os.path.dirname(__file__), '..', '..', 'design-sims', 'airhockey', 'frametime.json'), 'w'), indent=1)
