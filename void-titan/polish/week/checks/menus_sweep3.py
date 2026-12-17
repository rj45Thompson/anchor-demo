# Third menus sweep, one item per argument: shatter (BACK covers none of Shatterbelt's top line), boss (no full-screen pill on Boss Ripper's
# name), demo (on the House of Cars page BACK covers none of its words and no pill sits on them). SHOTS=dir saves pictures.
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
def ok(name, good, info=''):
    print(('ok   ' if good else 'FAIL ') + name + (' ' + str(info) if info != '' else ''))
    if not good: bad.append(name)
HIT = """(()=>{const k=document.querySelector('#fsBack');if(!k)return 'no BACK';const b=k.getBoundingClientRect(),out=[];
  const t=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
  while(n=t.nextNode()){if(!n.data.trim()||k.contains(n)||n.parentElement.closest('script,style')||!n.parentElement.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;
    const r=document.createRange();r.selectNodeContents(n);
    for(const q of r.getClientRects())if(q.width>1&&q.left<b.right-2&&q.right>b.left+2&&q.top<b.bottom-4&&q.bottom>b.top+4){out.push(n.data.trim().slice(0,30));break}}
  return out.join(' | ')})()"""
NOPILL = "(()=>{const e=document.querySelector('#fsPrompt');return !e||!e.getClientRects().length})()"
page = {'shatter': 'shatterbelt', 'boss': 'void-titan', 'demo': 'houseofcars-demo'}[what]
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    for w, h in [(844, 390), (412, 800)]:
        pg = b.new_page(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True)
        pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/{page}/'); pg.wait_for_timeout(3000)
        at = f'{w}x{h} {page}: '
        if what != 'boss':
            hit = pg.evaluate(HIT); ok(at + 'nothing written under BACK', hit == '', hit.encode('ascii', 'replace').decode())
        if what != 'shatter': ok(at + 'no full-screen pill', pg.evaluate(NOPILL))
        if SHOTS: pg.screenshot(path=f'{SHOTS}/{what}-{w}.png')
        pg.close()
    b.close()
srv.shutdown()
sys.exit(1 if bad else 0)
