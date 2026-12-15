# every computer walker's name tag says it is a bot, and the player count says when you are the only real person
import http.server, socketserver, threading, functools, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 844, 'height': 390})
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/void-titan/?offline'); pg.wait_for_function('window.__sbfHub', timeout=60000); pg.wait_for_timeout(2500)
    for _ in range(12):
        if not pg.evaluate("document.querySelector('#lobby').hidden"): break
        pg.keyboard.press('KeyE'); pg.wait_for_timeout(1500)
    pg.wait_for_timeout(4000)
    bots = pg.evaluate("[...document.querySelectorAll('#lTags .ltag.npc')].map(t=>t.textContent)")
    all_tags = pg.evaluate("document.querySelectorAll('#lTags .ltag').length")
    b.close()
src = (ROOT / 'void-titan' / 'lobby.js').read_text(encoding='utf8')
good = len(bots) >= 3 and all(t.endswith('BOT') for t in bots) and all_tags - len(bots) <= 1 and 'only you' in src
print(('ok   ' if good else 'FAIL ') + f'{len(bots)} walkers marked BOT of {all_tags} tags; lone-player wording: {"only you" in src}'); sys.exit(0 if good else 1)
