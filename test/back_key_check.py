"""The phone's Back button goes back one screen, as Escape does.

    py -3 test/back_key_check.py

Boss Ripper's Settings, opened from its menu: one Back lands on the menu, not in the street. Needs Playwright.
"""
import functools, http.server, socketserver, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass


class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    request_queue_size = 128
    def handle_error(self, *a): pass


CARDS = "[...document.querySelectorAll('.card')].filter(c=>!c.hidden&&c.id!=='rot'&&!c.classList.contains('ghost')).map(c=>c.id).join()"
srv = S(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
bad = 0
with sync_playwright() as p:
    br = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    c = br.new_context(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True)
    c.add_init_script("localStorage.setItem('sbf-title-seen','1')")
    pg = c.new_page()
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/void-titan/?offline')
    pg.wait_for_function('window.__sbf&&window.__sbfHub', timeout=90000); pg.wait_for_timeout(600)
    pg.keyboard.press('Enter'); pg.wait_for_function('__sbf.lobby.me', timeout=30000); pg.wait_for_timeout(800)
    pg.evaluate("__sbfHub.openGame()")
    pg.wait_for_function('!document.querySelector("#gamemenu").hidden&&!__sbfHub.anim', timeout=30000)
    for screen in ('shrine', 'notice', 'versus'):
        pg.evaluate("s=>__sbfHub.open(s)", screen); pg.wait_for_timeout(1000)
        was = pg.evaluate(CARDS)
        pg.go_back(); pg.wait_for_timeout(1000)
        now = pg.evaluate(CARDS)
        ok = now == 'gamemenu'
        bad += not ok
        print(('ok   ' if ok else 'FAIL ') + f'Back from {screen} ({was}) lands on the menu: {now}', flush=True)
        if not ok: pg.evaluate("__sbfHub.openGame()"); pg.wait_for_timeout(1500)
    br.close()
srv.shutdown()
print('all pass' if not bad else f'{bad} FAIL')
sys.exit(1 if bad else 0)
