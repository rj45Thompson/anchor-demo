"""py dragrace/frame_check.py [--root DIR] [--show]   (playwright and its Chromium; the three.js CDN, so the network)
The drag race's frame times at 844x390 touch, from a rAF logger that starts before the page does:
  load    the strip builds behind the loading screen (page start to the screen closing): the longest frame
  settle  the 2 s after the loading screen closes (first frames: pipelines, smoke, tyre camera)
  run     START to 3 s into the run (the tree, the launch, the first shifts), the house driver at the wheel
A frame over HITCH ms is a visible hitch. One ok/FAIL line a check, exit 1 on any FAIL. Numbers are this machine's: the limits are a bar a
page that spreads its build work clears, not a promise for a phone."""
import argparse, functools, http.server, os, socketserver, sys, threading, time
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARGS = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']
TARGET = {'load': 400, 'settle': 150, 'run': 120}   # AUTHORED ms: what no visible hitch means (--target); the load stretch is NOT there yet: the sky's PMREM build
# (~0.9 s), a car's GLB parse (~0.8 s) and ~40 lit-material shader builds (150-360 ms each) are one frame each, and three.js gives them no way to be split
BAR = {'load': 1700, 'settle': 300, 'run': 150}      # MEASURED 12-15 on this machine (first run: load 1167-1317 ms, settle 150-483, run 17-67): a regression bar
LOGGER = """(()=>{window.__f=[];let l=performance.now();const t=(n)=>{window.__f.push([n,n-l]);l=n;requestAnimationFrame(t)};requestAnimationFrame(t)})()"""
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
ap = argparse.ArgumentParser(); ap.add_argument('--root', default=ROOT); ap.add_argument('--show', action='store_true'); ap.add_argument('--target', action='store_true', help='hold the page to TARGET, not the regression bar'); ap.add_argument('--gear', default='paddles'); a = ap.parse_args(); LIMITS = TARGET if a.target else BAR
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True; allow_reuse_address = True
s = S(('127.0.0.1', 0), functools.partial(Q, directory=a.root)); threading.Thread(target=s.serve_forever, daemon=True).start()
base = 'http://127.0.0.1:%d' % s.server_address[1]
bad = 0
def check(n, ok, d=''):
    global bad
    print(('ok   ' if ok else 'FAIL ') + n + ('  ' + d if d else '')); bad += not ok
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=ARGS)
    ctx = b.new_context(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True)
    ctx.add_init_script("try{localStorage.setItem('hoc.gearbox','%s')}catch(e){}" % a.gear); ctx.add_init_script(LOGGER)
    pg = ctx.new_page(); pg.route('https://script.google.com/**', lambda r: r.abort())
    pg.goto(base + '/dragrace/')
    pg.wait_for_function("()=>!!(window.HOC&&window.HOC.state&&window.HOC.state.kind==='drag')", timeout=180000)
    t_ready = pg.evaluate("()=>performance.now()")
    pg.wait_for_function("()=>getComputedStyle(document.getElementById('loading')).display==='none'", timeout=60000)
    time.sleep(2.2)
    pg.evaluate("()=>{const b=document.getElementById('dftuego'); if(b&&b.offsetParent)b.click()}")
    t_start = pg.evaluate("()=>performance.now()")
    pg.evaluate("()=>window.HOC.dragBot()")
    time.sleep(3.2)
    f = pg.evaluate("()=>window.__f")
    # loading closed = the first frame after the strip's state exists is not exact; use the log's own marks: closing time from the page
    t_close = pg.evaluate("()=>window.HOC.loadClosedAt||null")
    close = t_close if t_close else t_ready
    def worst(lo, hi):
        w = [(d, t) for t, d in f if lo <= t < hi]
        return max(w) if w else (0, 0)
    stretches = {'load': (0, close), 'settle': (close, close + 2000), 'run': (t_start, t_start + 3000)}
    for k, (lo, hi) in stretches.items():
        d, t = worst(lo, hi)
        n = sum(1 for tt, dd in f if lo <= tt < hi and dd > 100)
        check('%s: the longest frame is under %d ms' % (k, LIMITS[k]), d <= LIMITS[k], 'longest %.0f ms at %.1f s; %d frames over 100 ms' % (d, t / 1000, n))
    if a.show:
        print(sorted(f, key=lambda x: -x[1])[:12])
    b.close()
sys.exit(1 if bad else 0)
