# shop-cut: on a phone the in-run shop shows things for sale at once, and a list that goes on fades out instead of being sliced.
import http.server, socketserver, threading, functools, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True)
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/void-titan/?offline'); pg.wait_for_function('window.__sbfHub', timeout=60000); pg.wait_for_timeout(2500)
    for _ in range(12):
        if not pg.evaluate("document.querySelector('#lobby').hidden"): break
        pg.keyboard.press('KeyE'); pg.wait_for_timeout(1500)
    pg.wait_for_timeout(2000); pg.evaluate("__sbfHub.open('gate')"); pg.wait_for_timeout(2000); pg.click('#bSolo'); pg.wait_for_timeout(2000); pg.click('#bFight'); pg.wait_for_timeout(2500)
    pg.click('#bShop'); pg.wait_for_timeout(2500)
    n, fade = pg.evaluate("(()=>{const c=document.querySelector('#shop .cols'),a=c.getBoundingClientRect();return [[...c.querySelectorAll('.it')].filter(e=>{const r=e.getBoundingClientRect();return r.top>=a.top&&r.bottom<=a.bottom}).length,getComputedStyle(c).maskImage!=='none'||c.scrollHeight<=c.clientHeight+6]})()")
    b.close()
good = n >= 2 and fade
print(('ok   ' if good else 'FAIL ') + f'{n} items fully on screen when the shop opens; list edge handled: {fade}'); sys.exit(0 if good else 1)
