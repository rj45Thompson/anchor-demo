# Cover fits without scrolling at the common phone/PC sizes. py -3 air-hockey/tests/_cover.py [outdir]
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from _common import *
from playwright.sync_api import sync_playwright
srv, port = serve(); bad = 0
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=CHROME, args=ARGS)
    for w, h, t in [(915, 412, 1), (844, 390, 1), (667, 375, 1), (412, 915, 1), (1280, 720, 0)]:
        c = b.new_context(viewport={'width': w, 'height': h}, has_touch=bool(t), is_mobile=bool(t)); p = c.new_page(); p.goto(f'http://127.0.0.1:{port}/air-hockey/index.html?mute=1'); p.wait_for_function('window.__ahReady'); p.wait_for_timeout(500)
        r = p.evaluate("() => { const c = document.getElementById('cover'), bb = [...c.querySelectorAll('button')].map(x => x.getBoundingClientRect()); return { sh: c.scrollHeight, ch: c.clientHeight, top: Math.min(...bb.map(x => x.top)), bot: Math.max(...bb.map(x => x.bottom)), h1: c.querySelector('h1').getBoundingClientRect().top }; }")
        ok = r['sh'] <= r['ch'] + 1 and r['bot'] <= h and r['h1'] >= 0; bad += not ok; print(w, h, r, 'OK' if ok else 'CLIPPED')
        if len(sys.argv) > 1: p.screenshot(path=os.path.join(sys.argv[1], f'cover_{w}x{h}.png'))
        c.close()
    b.close()
sys.exit(1 if bad else 0)
