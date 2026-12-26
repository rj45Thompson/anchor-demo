"""How long the warm-up behind the loading screen blocks the page, and whether it threw: py -3 dday/tests/warm.py"""
import functools, http.server, threading, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    ctx = b.new_context(viewport={'width': 915, 'height': 412}, has_touch=True, is_mobile=True); ctx.add_init_script("localStorage['dday-18']='1'")
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text[:120]) if m.type == 'warning' and 'warm' in m.text.lower() else None)
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/?waves&noclip'); pg.wait_for_function('window.__dday', timeout=240000)
    print('warm-up ms', pg.evaluate('window.__warmMs'), 'longest single slice ms', pg.evaluate('window.__warmWorst'), errs)
    b.close()
