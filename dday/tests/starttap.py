"""How long after a real touch on START does the page act on it? Raw touch events, no waiting by the test tool, straight after START shows and 1.5 s later.
py -3 dday/tests/starttap.py ROOT|https://address [...]   (other checkouts to compare; needs a turn)"""
import sys, functools, http.server, threading
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
def serve(r):
    if r.startswith('http'): return r
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=r)); threading.Thread(target=s.serve_forever, daemon=True).start(); return f'http://127.0.0.1:{s.server_address[1]}/dday/'
INIT = """localStorage['dday-18']='1'; window.__long = []; new PerformanceObserver(l => { for (const e of l.getEntries()) __long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({type: 'longtask', buffered: true});
addEventListener('touchstart', (e) => { window.__touch ??= [e.timeStamp, performance.now()]; }, true); addEventListener('click', (e) => { window.__click ??= [performance.now(), e.target.id]; }, true);
const w = setInterval(() => { const d = window.__dday; if (!d) return; const n = performance.now(); if (window.__click && d.S.mode !== 'title') window.__left ??= n; if (d.S.mode === 'play' && !d.cine.on) window.__play ??= n; if (d.battle.enemies.some(e => Math.hypot(...e.p) < 600)) window.__reach ??= n; }, 30);"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
    for wait, where in [(w, a) for w in (0, 1500) for a in sys.argv[1:]]:
        at = serve(where)
        c = b.new_context(viewport={'width': 915, 'height': 412}, has_touch=True, is_mobile=True); c.add_init_script(INIT)
        for who in ('new', 'returning'):
            g = c.new_page(); d = c.new_cdp_session(g); g.goto(at, wait_until='commit', timeout=90000)
            g.wait_for_function("window.__dday && !document.querySelector('#smoke') && document.querySelector('#go').getBoundingClientRect().width > 0 && (window.__shown ??= performance.now())", timeout=240000); g.wait_for_timeout(wait)
            x, y, sent = g.evaluate("(() => { const r = document.querySelector('#go').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, performance.now()]; })()")
            d.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]}); d.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
            try: g.wait_for_function('window.__reach', timeout=45000)
            except Exception: pass
            r = g.evaluate("({touch: window.__touch, click: window.__click, left: window.__left, play: window.__play, reach: window.__reach, shown: window.__shown, long: __long.filter(l => l[0] > __shown - 500 && l[1] > 300)})"); s = lambda v: None if v is None else round((v - sent) / 1000, 1)
            print(f'{where[-22:]} | START after {r["shown"] / 1000:.1f} s | {who}, touched {wait} ms after START showed: click felt {s(r["click"] and r["click"][0])} s, title left {s(r["left"])} s, playing {s(r["play"])} s, fighter in reach {s(r["reach"])} s | freezes over 0.3 s after START showed:', [(s(a), round(n / 1000, 1)) for a, n in r['long']], flush=True); g.close()
        c.close()
    b.close()
