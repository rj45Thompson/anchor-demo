"""Seconds from opening the page to a START that works, and how long the warm-up takes, for each game folder given, in turn, three times each (files from this computer, second visit).
py -3 dday/tests/loadtime.py ROOT [ROOT ...]"""
import sys, functools, http.server, threading, statistics
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
got = {r: [] for r in sys.argv[1:]}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    ports = {}
    for r in got:
        s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=r)); threading.Thread(target=s.serve_forever, daemon=True).start(); ports[r] = s.server_address[1]
    for i in range(3):
        for r in got:
            c = b.new_context(viewport={'width': 915, 'height': 412}, has_touch=True, is_mobile=True); c.add_init_script("localStorage['dday-18'] = '1'; localStorage['dday-seen-reel'] = '1'; localStorage['dday-seen-load'] = '1'; const t = setInterval(() => { if (window.__dday) { window.__ready = performance.now(); clearInterval(t); } }, 20)"); g = c.new_page()
            g.goto(f'http://127.0.0.1:{ports[r]}/dday/'); g.wait_for_function('window.__ready', timeout=240000); g.wait_for_timeout(200) if 'fixed' in r else g.wait_for_function('window.__warmDone', timeout=90000); x = g.evaluate('[__ready / 1000, (window.__warmMs || 0) / 1000, (window.__warmAll || 0) / 1000]'); got[r].append(x); parts = g.evaluate('window.__warmParts || []'); c.close()
            print(r, 'ready %.1f s, warm-up %.1f s, everything built after %.1f s' % tuple(x), flush=True)
    b.close()
for r, v in got.items(): print(r, 'middle: ready %.1f s, warm-up %.1f s, everything %.1f s' % tuple(statistics.median(q[k] for q in v) for k in range(3)))
print('slowest parts', sorted(parts, reverse=True)[:14])
