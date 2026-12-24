"""Seconds from START to a fighter in reach (600 m) and in view, for a first visit that watches the film, one that taps it away, and a second visit. Then the real first hit is up to the player.
py -3 dday/tests/firstshot.py"""
import sys, functools, http.server, threading, pathlib, time
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
SEEN = "(() => { const d = window.__dday; if (!d || d.S.mode !== 'play') return false; return d.battle.enemies.some(e => { if (Math.hypot(...e.p) > 600) return false; const V = d.camera.position.constructor, q = new V(...e.p).project(d.camera); return q.z < 1 && Math.abs(q.x) < 1 && Math.abs(q.y) < 1; }); })()"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
    c = b.new_context(viewport={'width': 915, 'height': 412}, has_touch=True, is_mobile=True); c.add_init_script("localStorage['dday-18'] = '1'")
    for name, tap, fresh in (('first visit, film watched', False, True), ('second visit', False, False), ('first visit, film tapped away', True, True)):
        g = c.new_page()
        if fresh: g.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/CREDITS.md'); g.evaluate("localStorage.clear()")
        g.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/'); g.wait_for_function("window.__dday && document.querySelector('#go').getBoundingClientRect().width > 0", timeout=240000); g.wait_for_timeout(2500)
        g.tap('#go'); t = time.time()
        g.evaluate("window.__fly = [0, 0]; window.__n = 0; window.__log = []; const t0 = performance.now(); let k = '', l = t0; const f = (n) => { __n++; const d = __dday, e = d.battle.enemies.reduce((m, e) => Math.min(m, Math.hypot(...e.p)), 9999), q = d.S.mode + (d.cine.on ? ' ' + d.cine.name : '') + (d.battle.enemies.length ? ' foes' : ''); if (q !== k || n - l > 400) __log.push(((n - t0) / 1000).toFixed(1) + ' ' + q + (n - l > 400 ? ' FROZE ' + ((n - l) / 1000).toFixed(1) : '') + (e < 9999 ? ' ' + Math.round(e) + ' m' : '')); k = q; l = n; if (__dday.cine.on) { __fly[0] ||= n; __fly[1] = n; } requestAnimationFrame(f); }; requestAnimationFrame(f); void 0"); n0 = time.time()
        if tap: g.wait_for_timeout(1200); g.touchscreen.tap(400, 200)
        try: g.wait_for_function(SEEN, timeout=40000); s = f'{time.time() - t:.1f} s'
        except Exception: s = 'not in 40 s, mode ' + str(g.evaluate('__dday.S.mode'))
        fl = g.evaluate('__fly'); print(name + ': START to a fighter in reach', s, f'| flyover {(fl[1] - fl[0]) / 1000:.1f} s, {g.evaluate("__n") / (time.time() - n0):.0f} fps', flush=True); print('   ', g.evaluate('__log'), flush=True); g.close()
    b.close()
