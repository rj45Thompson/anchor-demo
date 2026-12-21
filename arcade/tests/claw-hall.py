# the hall's claw machine (RJ 12-21 "the claw is broken"): walking up and pressing PLAY opens the real 3D claw (play3d/claw, f57f762a), not a 2D popup
#   py -3 arcade/tests/claw-hall.py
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
BASE = f'http://127.0.0.1:{srv.server_address[1]}/arcade/index.html'
bad = []
def ok(c, m):
    if not c: bad.append(m); print('FAIL ' + m, flush=True)
with sync_playwright() as p:
    br = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'])
    for tag, w, h, touch in (('pc', 1280, 720, False), ('phone', 412, 915, True), ('land', 915, 412, True)):
        c = br.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch); pg = c.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        pg.goto(BASE); pg.wait_for_timeout(5000)
        pg.evaluate("(()=>{const p=document.querySelector('#profile');if(p&&!p.hidden)document.querySelector('#pfGo').click()})()")
        pg.evaluate("__arcade.lobby.place(-5.3,1.9,0)"); pg.wait_for_timeout(1500)
        ok(pg.evaluate("__arcade.near") == 'claw', tag + ': standing at the claw machine')
        ok('CLAW' in pg.evaluate("document.querySelector('#hubAct').innerText"), tag + ': the prompt names the claw')
        pg.evaluate("document.querySelector('#hubAct').click()") if touch else pg.keyboard.press('e')
        pg.wait_for_timeout(9000)
        ok(not pg.evaluate("!!document.querySelector('#clawCard')"), tag + ': no 2D claw popup opens')
        fr = [f for f in pg.frames if '/play3d/claw/' in f.url]
        ok(len(fr) == 1, tag + ': the real 3D claw (play3d/claw) is what opens')
        if fr:
            f = fr[0]; f.wait_for_function('window.__claw && window.__claw.api', timeout=20000)
            ok(f.evaluate("document.querySelector('#drop')!==null"), tag + ': DROP button is there')
            f.evaluate("(()=>{const a=__claw.api,q=a.prizes[0];a.set(q.b.position.x,q.b.position.z)})()"); f.evaluate("__claw.api.drop()"); f.wait_for_timeout(1500)
            ok(f.evaluate("__claw.state") in ('down', 'mash', 'wheel', 'close', 'up', 'carry'), tag + ': DROP sends the claw down (a first visit has 3 free tokens, so it goes into the mash)')
        ok(not errs, tag + ': no page errors ' + str(errs[:2]))
        c.close()
    br.close()
print('claw-hall ok' if not bad else f'{len(bad)} failed'); sys.exit(1 if bad else 0)
