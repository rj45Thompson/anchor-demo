"""Held fire, zoom and aiming finger: real touches (CDP). A thumb that slides off keeps firing, lifting it off the button stops it, and losing the page lets everything go.
py -3 dday/tests/letgo.py [another checkout]   (needs a browser turn)"""
import sys, functools, http.server, threading, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parents[2]; bad = 0
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
def ok(what, got, want):
    global bad
    good = got == want; bad += not good; print('ok  ' if good else 'FAIL', what, '' if good else f'got {got}, want {want}', flush=True)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
    c = b.new_context(viewport={'width': 915, 'height': 412}, has_touch=True, is_mobile=True); c.add_init_script("localStorage['dday-18'] = '1'")
    g = c.new_page(); errs = []; g.on('pageerror', lambda e: errs.append(str(e))); cdp = c.new_cdp_session(g)
    g.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?waves&noclip&nocine&nosky'); g.wait_for_function('window.__dday && window.__warmDone', timeout=240000)
    g.evaluate('__dday.start()'); g.wait_for_function('__dday.S.mode === "play" && __dday.S.moving <= 0', timeout=60000); g.wait_for_timeout(500)
    touch = lambda kind, *pts: (cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(pts)]}), g.wait_for_timeout(150))
    mid = lambda s: g.evaluate("(s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }", s)
    S = lambda k: g.evaluate(f'__dday.S.{k}'); aim = lambda: g.evaluate('__dday.S.want[__dday.S.station].az')
    back = lambda: g.evaluate("__dday.S.mode === 'play' || __dday.start()") or g.wait_for_function('__dday.S.mode === "play" && __dday.S.moving <= 0', timeout=60000)
    for name, sel, key in (('fire', '#tFire', 'firing'), ('zoom', '#tZoom', 'zoom')):
        back(); at = mid(sel)
        touch('touchStart', at); ok(f'{name}: held', S(key), True)
        touch('touchMove', (at[0], at[1] - 120)); ok(f'{name}: the thumb slid off, still held', S(key), True)
        touch('touchEnd'); ok(f'{name}: lifted off the button', S(key), False)
        touch('touchStart', at); touch('touchCancel'); ok(f'{name}: touch taken away by the phone', S(key), False)
        for ev in ('blur', 'pagehide'):
            back(); touch('touchStart', at); ok(f'{name}: held again', S(key), True); g.evaluate(f"dispatchEvent(new Event('{ev}'))"); ok(f'{name}: {ev}', S(key), False); touch('touchCancel')
        back(); touch('touchStart', at); g.evaluate("Object.defineProperty(document, 'hidden', {value: true, configurable: true}); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; document.dispatchEvent(new Event('visibilitychange'))")
        ok(f'{name}: hidden tab', S(key), False); touch('touchCancel')
    # an aiming finger whose release never came: the next finger must aim
    back(); g.evaluate("document.querySelector('canvas').dispatchEvent(new PointerEvent('pointerdown', {pointerType: 'touch', pointerId: 77, clientX: 450, clientY: 120, bubbles: true}))"); g.evaluate("dispatchEvent(new Event('blur'))")
    a = aim(); touch('touchStart', (450, 110)); touch('touchMove', (520, 110)); touch('touchEnd'); ok('a new finger aims after a lost one', abs(aim() - a) > .02, True)
    print('errors', errs); b.close()
print('FAILED' if bad else 'ALL OK', bad); sys.exit(bool(bad))
