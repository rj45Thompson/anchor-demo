# the versus results card: one press of Escape (what the phone's Back button sends) must press its leave button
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
    pg.evaluate("(()=>{for(const c of document.querySelectorAll('.card'))c.hidden=c.id!=='vres';window.__left=0;document.querySelector('#vrLeave').addEventListener('click',()=>window.__left++)})()")
    pg.evaluate("dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',key:'Escape',bubbles:true}))"); pg.wait_for_timeout(500)
    n = pg.evaluate('window.__left'); b.close()
print(('ok   ' if n == 1 else 'FAIL ') + f'Back on the versus results pressed LEAVE {n} times (want 1)'); sys.exit(0 if n == 1 else 1)
