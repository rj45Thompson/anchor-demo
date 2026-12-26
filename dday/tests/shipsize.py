"""Every detail level of a model is the size of the model (the merge once shrank every formation ship to a 2 m cube). py -3 dday/tests/shipsize.py"""
import sys, functools, http.server, threading, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
SPAN = {'b17': 31.6, 'b24': 33.5, 'p47': 12.4, 'spitfire': 11.2, 'bf109': 9.9, 'fw190': 10.5}
bad = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    ctx = b.new_context(viewport={'width': 640, 'height': 360}); ctx.add_init_script("localStorage['dday-18']='1'")
    pg = ctx.new_page(); pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?waves&noclip&nocine&fixedres'); pg.wait_for_function('window.__dday', timeout=240000)
    for kind, span in SPAN.items():
        for lvl in ('', '#lod', '#far'):
            s = pg.evaluate(f'__dday.modelSize("{kind}{lvl}")')
            if s is None: print('--  ', kind + lvl, 'not present'); continue
            width = max(s[0], s[2])   # the span lies along x or z depending on the file
            ok = abs(width - span) / span < 0.06
            print(('ok   ' if ok else 'FAIL ') + f'{kind}{lvl}: widest horizontal size {width:.1f} m (wingspan {span})')
            if not ok: bad.append(kind + lvl)
    b.close()
sys.exit(1 if bad else 0)
