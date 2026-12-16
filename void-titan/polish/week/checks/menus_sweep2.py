# Second menus sweep, one item per argument: pages (on Duet Night, Proof of work, u2ue and the options bot BACK covers none of the page's
# words or buttons and no full-screen pill sits on them), suds (the pill is off Suds & Thunder's name), undertow (a phone's title card gives
# touch controls only, a desktop's gives keys and mouse only). SHOTS=dir saves pictures.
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

HIT = """(()=>{const k=document.querySelector('#fsBack');if(!k)return 'no BACK';const b=k.getBoundingClientRect(),out=[];
  const t=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
  while(n=t.nextNode()){if(!n.data.trim()||k.contains(n)||n.parentElement.closest('script,style')||!n.parentElement.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;
    const r=document.createRange();r.selectNodeContents(n);
    for(const q of r.getClientRects())if(q.width>1&&q.left<b.right-2&&q.right>b.left+2&&q.top<b.bottom-4&&q.bottom>b.top+4){out.push(n.data.trim().slice(0,30));break}}
  return out.join(' | ')})()"""
NOPILL = "(()=>{const e=document.querySelector('#fsPrompt');return !e||!e.getClientRects().length})()"
PAGES = {'pages': ['karaoke', 'proof', 'u2ue', 'options-bot'], 'suds': ['brawler'], 'undertow': ['undertow']}[what]
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    sizes = [(844, 390, True), (412, 800, True)] if what == 'pages' else [(844, 390, True)]
    if what == 'undertow': sizes.append((1280, 640, False))
    for w, h, touch in sizes:
        for name in PAGES:
            pg = b.new_page(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch)
            pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/{name}/'); pg.wait_for_timeout(2500)
            at = f'{w}x{h} {name}: '
            if what == 'pages':
                hit = pg.evaluate(HIT)
                ok(at + 'nothing written under BACK', hit == '', hit)
                ok(at + 'no full-screen pill', pg.evaluate(NOPILL))
            elif what == 'suds':
                ok(at + 'no full-screen pill on the title', pg.evaluate(NOPILL))
            else:
                t = pg.inner_text('#msg')
                if touch: ok(at + 'touch words only', 'thumb' in t and not any(k in t for k in ('WASD', 'mouse', 'Space', 'mutes')), t)
                else: ok(at + 'keys and mouse only', 'WASD' in t and 'thumb' not in t and 'phone' not in t, t)
            if SHOTS: pg.screenshot(path=f'{SHOTS}/{what}-{name}-{w}.png')
            pg.close()
    b.close()
srv.shutdown()
sys.exit(1 if bad else 0)
