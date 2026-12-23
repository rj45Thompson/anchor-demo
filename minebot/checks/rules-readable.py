# Both halves of both starter rules can be read at every size: the chosen words fit inside their plates, nothing clipped or cut off.
#   py -3 minebot/checks/rules-readable.py [screenshot-folder]
import os
QS = os.environ.get('MB_QS', '')   # '' = the 3D look, '?oldlook=1' = the flat one
import functools, http.server, pathlib, socketserver, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
SHOTS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, *a): pass
s = S(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=s.serve_forever, daemon=True).start()
bad = 0
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True)
    for name, w, h, t in (('desk', 1280, 720, False), ('land', 915, 412, True), ('up', 412, 915, True)):
        c = b.new_context(viewport={'width': w, 'height': h}, has_touch=t, is_mobile=t); pg = c.new_page()
        pg.goto('http://127.0.0.1:%d/minebot/%s' % (s.server_address[1], QS)); pg.wait_for_timeout(1500)
        if pg.locator('#rbtn').count(): pg.locator('#start').click(); pg.wait_for_timeout(300); pg.locator('#rbtn').click(); pg.wait_for_timeout(500)   # 3D look: open the cards first
        cut = pg.evaluate("""()=>{const all=[...document.querySelectorAll('.rule .pick')];
          if(all.length<4) return [{t:'fewer than four rule halves on the page', n:all.length}];
          return all.map(e=>{const b=e.querySelector('b'), r=b.getBoundingClientRect(), p=e.getBoundingClientRect();
            return {t:b.textContent, ok:b.textContent.length>=3 && r.width>0 && r.left>=p.left-1 && r.right<=p.right+1 && r.top>=p.top-1 && r.bottom<=p.bottom+1 && e.scrollWidth<=e.clientWidth+1 && getComputedStyle(b).textOverflow!='ellipsis'}}).filter(x=>!x.ok)}""")
        print(('ok   ' if not cut else 'FAIL ') + f'{name}: every rule reads in full {cut or ""}'); bad += bool(cut)
        if SHOTS: pg.screenshot(path=str(SHOTS / f'rules_{name}.png'))
        c.close()
    b.close()
sys.exit(1 if bad else 0)
