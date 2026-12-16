# The school's top bar on an upright phone: the profile picture sits inside its own button, and every button in the bar is on the screen.
#   py -3 arcade/tests/phone-bar.py [screenshot.png]
import functools, http.server, pathlib, socketserver, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, *a): pass
s = S(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=s.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 412, 'height': 915}, has_touch=True, is_mobile=True)
    pg.goto(f'http://127.0.0.1:{s.server_address[1]}/school/?offline')
    pg.wait_for_function('window.__arcade&&__arcade.timing.ms!==null', timeout=90000)
    pg.evaluate("(()=>{const p=document.querySelector('#profile');if(p&&!p.hidden)document.querySelector('#pfGo').click();document.querySelector('#schoolIntro').hidden=true})()"); pg.wait_for_timeout(1500)
    bad = pg.evaluate("""()=>{const out=[], r=e=>e.getBoundingClientRect(), me=r(document.querySelector('#lMe')), pic=r(document.querySelector('#lMePic'));
      if(pic.left<me.left||pic.right>me.right||pic.top<me.top||pic.bottom>me.bottom) out.push('the picture ('+Math.round(pic.width)+' px) overflows its button ('+Math.round(me.width)+' px)');
      for(const e of document.querySelectorAll('#lobby .ltop button, #lobby .ltop a')){const x=r(e); if(x.width&&(x.left<0||x.right>innerWidth)) out.push((e.id||e.textContent)+' is off the screen');}
      return out}""")
    if len(sys.argv) > 1: pg.screenshot(path=sys.argv[1], clip={'x': 0, 'y': 0, 'width': 412, 'height': 100})
    b.close()
for m in bad: print('FAIL ' + m)
print('ok   phone bar' if not bad else f'FAIL phone bar ({len(bad)})'); sys.exit(1 if bad else 0)
