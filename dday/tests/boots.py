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
    first = None
    for q, W, H in (('', 915, 412), ('?noclip&nocine&nosky', 915, 412), ('?noclip', 915, 412), ('?nowarm&noclip&nocine', 915, 412), ('?darksky&noclip&nocine', 915, 412), ('?noclip&nocine', 412, 915), ('?noclip', 412, 915)):
        c = b.new_context(viewport={'width': W, 'height': H}, has_touch=True, is_mobile=True); c.add_init_script("localStorage['dday-18'] = '1'")   # past the age question, which loads nothing until it is answered
        g = c.new_page(); errs, said = [], []; g.on('pageerror', lambda e: errs.append(str(e)[:160])); g.on('console', lambda m: said.append(m.text[:160]) if m.type in ('error', 'warning') else None); g.goto(f'http://127.0.0.1:{srv.server_address[1]}/dday/{q}')
        try: g.wait_for_function('window.__dday && window.__warmDone', timeout=90000, polling=200); up = True
        except Exception: up = False
        ok = up and not errs; bad += not ok; print('ok  ' if ok else 'FAIL', f'{W}x{H}', q or '(plain)', errs, 'before START', g.evaluate('window.__warmMs'), 'all', g.evaluate('window.__warmAll'), 'kinds of glow', g.evaluate('window.__warmKinds'), flush=True)
        if not ok: print('    ', g.evaluate("({game: !!window.__dday, mode: document.body.dataset.mode, hidden: document.hidden, parts: (window.__warmParts || []).length, last: (window.__warmParts || []).slice(-2)})"), said[-4:], flush=True)
        if first is None and ok: first = c; g.tap('#go')   # a game stays running beside the rest, as in the picture tests
        else: c.close()
    b.close()
sys.exit(1 if bad else 0)
