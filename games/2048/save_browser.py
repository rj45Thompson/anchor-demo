# A broken saved game must not stop the board building (headless system Chrome).   py -3 games/2048/save_browser.py
import functools, http.server, pathlib, socketserver, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, r, c): pass
srv = S(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_address[1]}/games/2048/index.html'
bad = []
def ok(c, m):
    print(('ok   ' if c else 'FAIL ') + m, flush=True)
    if not c: bad.append(m)
with sync_playwright() as p:
    br = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True)
    for saved in ['{"grid":', '{}']:
        c = br.new_context(viewport={'width': 600, 'height': 800})
        c.add_init_script("localStorage.setItem('classics.2048.bestScore','77');localStorage.setItem('classics.2048.gameState'," + repr(saved) + ")")
        pg = c.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        pg.goto(URL); pg.wait_for_function('window.game2048', timeout=15000); pg.wait_for_timeout(800)
        ok(pg.locator('.tile-container .tile').count() >= 2, f'save {saved!r}: the board builds with tiles')
        ok(not errs, f'save {saved!r}: no console error {errs[:2]}')
        ok(pg.evaluate("localStorage.getItem('classics.2048.bestScore')") == '77', f'save {saved!r}: best score untouched')
        c.close()
    br.close()
srv.shutdown(); print('FAILED' if bad else 'all passed'); sys.exit(1 if bad else 0)
