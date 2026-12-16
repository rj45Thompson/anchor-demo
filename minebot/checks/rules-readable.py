# Both halves of both starter rules can be read at every size: the chosen words fit inside their dropdowns.
#   py -3 minebot/checks/rules-readable.py [screenshot-folder]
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
        pg.goto('http://127.0.0.1:%d/minebot/' % s.server_address[1]); pg.wait_for_timeout(1500)
        cut = pg.evaluate("""()=>[...document.querySelectorAll('.rule select')].map(e=>{const st=getComputedStyle(e), x=document.createElement('canvas').getContext('2d');
          x.font=st.font; const t=e.options[e.selectedIndex].text, room=e.clientWidth-parseFloat(st.paddingLeft)-parseFloat(st.paddingRight)-14;
          return {t, need:Math.round(x.measureText(t).width), room:Math.round(room)}}).filter(r=>r.need>r.room)""")
        print(('ok   ' if not cut else 'FAIL ') + f'{name}: every rule reads in full {cut or ""}'); bad += bool(cut)
        if SHOTS: pg.screenshot(path=str(SHOTS / f'rules_{name}.png'))
        c.close()
    b.close()
sys.exit(1 if bad else 0)
