"""A game saved in Doom and closed at once is still there: the cabinet's CLOSE must not drop it.

    py -3 test/dos_save_on_close_check.py

Doom is opened from the arcade's overlay, a game is started, saved to the first slot (F2), and CLOSE is pressed a
moment later, well inside the player's own 4 s save timer. The save file must be in the browser afterwards.
Needs Playwright and Google Chrome.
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


srv = S(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_address[1]}/'
SAVED = "Object.keys(JSON.parse(localStorage.getItem('classics.save.doom')||'{}')).filter(n=>/DOOMSAV/i.test(n))"

with sync_playwright() as p:
    br = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    pg = br.new_page(viewport={'width': 1280, 'height': 720})
    errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(BASE + 'test/overlay_host.html')
    pg.wait_for_function('window.game')
    pg.evaluate("game.open({id:'doom',title:'DOOM',url:'../games/doom/',keepEsc:true})")
    f = pg.wait_for_selector('#arcGame iframe').content_frame()
    f.locator('#start').click(timeout=30000)
    f.wait_for_function('window.__dos && __dos.state().frames>100', timeout=90000)
    pg.wait_for_timeout(5000)

    def key(k, wait=900):
        pg.keyboard.down(k); pg.wait_for_timeout(120); pg.keyboard.up(k); pg.wait_for_timeout(wait)

    for k in ('Escape', 'Enter', 'Enter', 'Enter'):   # menu, New Game, episode, skill
        key(k)
    pg.wait_for_timeout(4000)
    assert not pg.evaluate(SAVED), 'a save was there before saving'
    for k in ('F2', 'Enter', 'KeyA'):   # Save Game, first slot, a name
        key(k)
    key('Enter', 250)
    pg.locator('#arcClose').click()
    pg.wait_for_timeout(5000)
    saved, left = pg.evaluate(SAVED), pg.locator('#arcGame iframe').count()
    br.close()
srv.shutdown()
ok = bool(saved) and not left and not errors
print(('ok   ' if ok else 'FAIL ') + f'saved files after close: {saved}, frames left: {left}, errors: {errors[:3]}')
sys.exit(0 if ok else 1)
