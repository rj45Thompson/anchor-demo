# profile-back: on a phone, a long profile scrolls above its buttons; BACK never sits on top of the numbers.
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
    pg = b.new_page(viewport={'width': 667, 'height': 375}, has_touch=True, is_mobile=True)
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/void-titan/?offline'); pg.wait_for_function('window.__sbfHub', timeout=60000); pg.wait_for_timeout(2500)
    for _ in range(12):
        if not pg.evaluate("document.querySelector('#lobby').hidden"): break
        pg.keyboard.press('KeyE'); pg.wait_for_timeout(1500)
    pg.wait_for_timeout(2000); pg.evaluate("__sbfHub.open('notice')"); pg.wait_for_timeout(2500)
    over = pg.evaluate("""(()=>{const body=document.querySelector('#prBody');body.insertAdjacentHTML('beforeend','<p>Best kill: 1:02</p>'.repeat(8));
      const m=document.querySelector('#profile .mpanel'),a=document.querySelector('#prActs').getBoundingClientRect(),z=body.getBoundingClientRect(),s=m.getBoundingClientRect();
      return Math.round(Math.min(z.bottom,s.bottom)-a.top)})()""")
    pg.screenshot(path=str(pathlib.Path(__import__('tempfile').gettempdir()) / 'profile_back.png'))
    b.close()
print(('ok   ' if over <= 0 else 'FAIL ') + f'the buttons cover {max(over,0)} px of the profile'); sys.exit(0 if over <= 0 else 1)
