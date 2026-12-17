# Third models and pictures sweep, one page per argument (gga, priorgpt, 3d), on a phone held sideways and upright: the page's title or its
# way home is what a finger reaches (not under the arcade's BACK) and no full-screen pill lies over its words. SHOTS=dir saves pictures.
import http.server, socketserver, threading, functools, pathlib, sys, os
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, *a): pass
srv = S(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
what = sys.argv[1]; SHOTS = os.environ.get('SHOTS'); bad = []
SEL = {'gga': 'a[href="../"]', 'priorgpt': 'header.top a[href="../"]', '3d': '#treeHead h1'}[what]
def ok(name, good, info=''):
    print(('ok   ' if good else 'FAIL ') + name + (' ' + str(info) if info != '' else ''))
    if not good: bad.append(name)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    for w, h in [(844, 390), (412, 800)]:
        pg = b.new_page(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True)
        pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/{what}/'); pg.wait_for_timeout(3500)
        at = f'{w}x{h} {what}: '
        hit = pg.evaluate("""s=>{const e=document.querySelector(s);if(!e)return 'missing';const r=document.createRange();r.selectNodeContents(e);
          const q=r.getClientRects()[0],t=document.elementFromPoint(q.left+6,q.top+q.height/2);return e.contains(t)?'':(t&&(t.id||t.tagName))}""", SEL)
        ok(at + SEL + ' is not covered', hit == '', hit)
        ok(at + 'no full-screen pill', pg.evaluate("(()=>{const e=document.querySelector('#fsPrompt');return !e||!e.getClientRects().length})()"))
        if SHOTS: pg.screenshot(path=f'{SHOTS}/{what}-{w}x{h}.png')
        pg.close()
    b.close()
srv.shutdown()
sys.exit(1 if bad else 0)
