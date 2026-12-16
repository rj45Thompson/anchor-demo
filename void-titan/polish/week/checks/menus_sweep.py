# Menus sweep, one item per argument: back (the BACK button is not laid over the page's own title, breadcrumb or links), pill (no
# TAP FOR FULL SCREEN over pages that are read or set up before anything is played), relay (PhonePad with no relay says so in player words,
# with TRY AGAIN, not an address and a close code). SHOTS=dir saves pictures.
import http.server, socketserver, threading, functools, pathlib, sys, os
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, *a): pass
srv = S(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
sys.stdout.reconfigure(encoding='utf-8'); what = sys.argv[1]; SHOTS = os.environ.get('SHOTS'); bad = []
def ok(name, good, info=''):
    print(('ok   ' if good else 'FAIL ') + name + (' ' + str(info) if info != '' else ''))
    if not good: bad.append(name)
PAGES = ['headhunt', 'snipershot', 'memsentinel', 'phonepad', 'arena', 'guitar']
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    for w, h in ((844, 390), (412, 800)):
        for name in (['phonepad'] if what == 'relay' else PAGES):
            pg = b.new_page(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True)
            if what == 'relay':
                pg.route('**/*workers.dev/**', lambda r: r.abort())
            pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/{name}/'); pg.wait_for_timeout(2000)
            at = f'{w}x{h} {name}: '
            if what == 'pill':
                ok(at + 'no full-screen pill', pg.evaluate("(()=>{const e=document.querySelector('#fsPrompt');return !e||!e.getClientRects().length})()"))
            elif what == 'back':
                hit = pg.evaluate("""(()=>{const k=document.querySelector('#fsBack');if(!k)return 'no BACK';const b=k.getBoundingClientRect(),out=[];
                  const t=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
                  while(n=t.nextNode()){if(!n.data.trim()||k.contains(n)||n.parentElement.closest('script,style')||!n.parentElement.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;
                    const r=document.createRange();r.selectNodeContents(n);
                    for(const q of r.getClientRects())if(q.width>1&&q.left<b.right-2&&q.right>b.left+2&&q.top<b.bottom-4&&q.bottom>b.top+4){out.push(n.data.trim().slice(0,30));break}}
                  return out.join(' | ')})()""")
                ok(at + 'nothing written under BACK', hit == '', hit)
            else:
                pg.wait_for_timeout(2500)
                t = pg.inner_text('#join')
                ok(at + 'no address or code shown', 'http' not in t and 'relay' not in t.lower(), t[:160])
                ok(at + 'a TRY AGAIN button', pg.locator('#join button', has_text='Try again').count() == 1)
            if SHOTS: pg.screenshot(path=f'{SHOTS}/{what}-{name}-{w}.png')
            pg.close()
    b.close()
srv.shutdown()
sys.exit(1 if bad else 0)
