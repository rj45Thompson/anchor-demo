# Star Fighter on a sideways phone (in the arcade frame, 844x351): the control card fits on screen and names no keyboard keys
import http.server, socketserver, threading, functools, sys
from playwright.sync_api import sync_playwright
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory='D:/code/starfighter')); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 844, 'height': 351}, has_touch=True, is_mobile=True)
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/'); pg.wait_for_timeout(9000)
    pg.evaluate("window.__done=0;showControlCard(()=>{})"); pg.wait_for_timeout(500)
    r = pg.evaluate("(()=>{const x=[...document.querySelectorAll('#awaken .box.first')].pop();const b=x.getBoundingClientRect();return [Math.round(b.top),Math.round(b.bottom),innerHeight,x.innerText]})()"); b.close()
keys = [k for k in ('Space', 'Shift', 'left-mouse', 'right-mouse', 'Enter', 'Esc') if k in r[3]]
good = r[0] >= 0 and r[1] <= r[2] and not keys
print(('ok   ' if good else 'FAIL ') + f'card from {r[0]} to {r[1]} on a {r[2]} px screen; keyboard words: {keys}'); sys.exit(0 if good else 1)
