"""The quick cut-out against three.js's raycaster, all three guns, thousands of directions: same answer, and the time each takes.   py -3 dday/tests/cutout.py   (needs a browser turn)"""
import sys, functools, http.server, threading, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    c = b.new_context(viewport={'width': 915, 'height': 412}); c.add_init_script("localStorage['dday-18']='1'"); g = c.new_page(); errs = []; g.on('pageerror', lambda e: errs.append(str(e)))
    g.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?waves&noclip&nocine'); g.wait_for_function('window.__dday && window.__warmDone', timeout=240000); bad = 0
    for gun, lo, hi in (('ball', -90, 4), ('top', -3, 85), ('tail', -32, 42)):
        r = g.evaluate("""([gun, lo, hi]) => { let n = 0, hit = 0, diff = [], a = 0, b = 0, worst = 0; const R = Math.PI / 180;
          for (let i = 0; i < 4500; i++) { const tail = i >= 2500, q = {az: (tail ? 168 + (i * 137.508 % 24) : i * 137.508 % 360) * R, el: (lo + (tail ? Math.min(25, hi - lo) : hi - lo) * ((i * .754877) % 1)) * R};   // the last 2000 close round the tail: from the top turret only the fin is in the way
            let t = performance.now(); const s = __dday.maskedSlow(gun, q); a += performance.now() - t;
            t = performance.now(); const f = __dday.masked(gun, q); const m = performance.now() - t; b += m; worst = Math.max(worst, m); n++; hit += s; if (s !== f) diff.push([+(q.az / R).toFixed(2), +(q.el / R).toFixed(2), s, f]); }
          return {n, hit, differ: diff.length, first: diff.slice(0, 5), oldMs: +(a / n).toFixed(2), newMs: +(b / n).toFixed(3), newWorst: +worst.toFixed(1)}; }""", [gun, lo, hi])
        bad += r['differ'] or not 0 < r['hit'] < r['n']; print('FAIL' if r['differ'] else 'ok  ', gun, r, flush=True)
    print('errors', errs); b.close()
sys.exit(bool(bad or errs))
