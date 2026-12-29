"""The title card and the gun buttons are whole on the screen, at phone and PC sizes.   py -3 dday/tests/fits.py <folder>   (needs a gpu turn)"""
import functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright
OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True); bad = 0
class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(pathlib.Path(__file__).resolve().parents[2]))); threading.Thread(target=srv.serve_forever, daemon=True).start()
BOX = "(e) => { const r = e.getBoundingClientRect(); return [r.left + .4, r.top + .4, r.right - .4, r.bottom - .4].map(Math.round); }"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    # 780x320, 640x300: a phone held sideways with the browser's own bar over the page
    for touch, sizes in ((1, [(844, 390), (780, 320), (667, 375), (640, 300), (390, 780), (390, 660), (360, 640), (320, 568)]), (0, [(1280, 720), (1366, 650), (1920, 1080), (1024, 600)])):
        c = b.new_context(viewport={'width': sizes[0][0], 'height': sizes[0][1]}, device_scale_factor=2 if touch else 1, has_touch=bool(touch), is_mobile=bool(touch)); c.add_init_script("localStorage['dday-18'] = '1'"); g = c.new_page()
        g.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?noclip&fixedres'); g.wait_for_function('window.__dday && window.__warmDone', timeout=120000)
        def look(what, sel):
            global bad
            for w, h in sizes:
                g.set_viewport_size({'width': w, 'height': h}); g.wait_for_timeout(350); g.screenshot(path=str(OUT / f'{what}-{w}x{h}.png'))
                r = g.evaluate(f"(s) => [...document.querySelectorAll(s)].filter((e) => e.offsetParent || getComputedStyle(e).position === 'fixed').map((e) => [e.id || e.className || e.tagName, ({BOX})(e)])", sel)
                off = [x for x in r if x[1][2] > x[1][0] and (x[1][0] < 0 or x[1][1] < 0 or x[1][2] > w or x[1][3] > h)]; bad += bool(off) or not r; print('FAIL' if off or not r else 'ok  ', what, f'{w}x{h}', off or r[0], flush=True)
        look('title', '#title .card, #title .card > *, #title .btn')
        g.set_viewport_size({'width': sizes[0][0], 'height': sizes[0][1]}); (g.tap if touch else g.click)('#go'); g.wait_for_function('__dday.S.mode === "play" && __dday.battle.guard.stage === "fight"', timeout=60000); g.wait_for_timeout(500)
        look('play', '#stations button, #tFire, #tZoom, #tPause')
        if touch:
            for w, h in sizes:
                g.set_viewport_size({'width': w, 'height': h}); g.wait_for_timeout(300)
                r = g.evaluate("() => { const R = (q) => [...document.querySelectorAll(q)].map((e) => e.getBoundingClientRect()), all = [...R('#stations button'), ...R('#tZoom'), ...R('#tFire'), ...R('#gauges')], hit = []; all.forEach((a, i) => all.forEach((b, j) => { if (i < j && a.width && b.width && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) hit.push([i, j]); })); return {small: R('#stations button, #tZoom').filter((e) => e.width < 44 || e.height < 44).length, hit, tops: Math.round(Math.min(...R('#stations button, #tZoom').map((e) => e.top)))}; }")
                ok = not r['small'] and not r['hit']; bad += not ok; print('ok  ' if ok else 'FAIL', f'{w}x{h} buttons 44 px or more, none on another or on the dials', r, flush=True)
            # a fighter behind the zoom button: the button goes faint
            g.set_viewport_size({'width': 844, 'height': 390}); seen = False
            for i in range(60):
                g.evaluate("(k) => { const e = [...__dday.battle.enemies].filter((e) => e.state !== 'down').sort((a, b) => Math.hypot(...a.p) - Math.hypot(...b.p))[0]; if (e) __dday.aimAt(Math.atan2(e.p[0], -e.p[2]) + .35 + (k % 12) * .05, Math.atan2(e.p[1], Math.hypot(e.p[0], e.p[2])) + .08); }", i); g.wait_for_timeout(180)
                if g.evaluate("!!document.querySelector('#tZoom.see')"): g.wait_for_timeout(120); g.screenshot(path=str(OUT / 'under.png')); seen = g.evaluate("+getComputedStyle(document.querySelector('#tZoom')).opacity"); break
            bad += not seen; print('ok  ' if seen else 'FAIL', 'a fighter under the zoom button shows through it, the button at', seen, flush=True)
        c.close()
    b.close()
sys.exit(bool(bad))
