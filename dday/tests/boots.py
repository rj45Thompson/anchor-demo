"""Does the page come up at all, in each of the ways the tests and players open it? py -3 dday/tests/boots.py"""
import sys, functools, http.server, threading, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]; bad = 0
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    for q in ('', '?noclip&nocine&nosky', '?noclip', '?nowarm&noclip&nocine', '?darksky&noclip&nocine'):
        g = b.new_page(viewport={'width': 915, 'height': 412}); errs = []; g.on('pageerror', lambda e: errs.append(str(e)[:160])); g.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/{q}')
        try: g.wait_for_function('window.__dday && window.__warmDone', timeout=90000); up = True
        except Exception: up = False
        ok = up and not errs; bad += not ok; print('ok  ' if ok else 'FAIL', q or '(plain)', errs, 'before START', g.evaluate('window.__warmMs'), 'all', g.evaluate('window.__warmAll'), 'kinds of glow', g.evaluate('window.__warmKinds'), flush=True); g.close()
    b.close()
sys.exit(1 if bad else 0)
