# shared harness for the co-op browser tests: serve the repo, take the browser lock, open ogtd/coop.html in headless system Chrome
import os,threading,http.server,functools,socketserver,pathlib,time,contextlib
from playwright.sync_api import sync_playwright
ROOT=str(pathlib.Path(__file__).resolve().parents[2])
SHOTS=os.environ.get('SHOTS','C:/Users/r_jay/.claude/games-polish/for-rj')
LOCK='C:/Users/r_jay/.claude/games-polish/.browser-lock-mine'
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads=True
    def handle_error(self,*a): pass
FAKE_PADS="""
window.__pads=[];
navigator.getGamepads=()=>window.__pads.map((p,i)=>p&&{index:i,connected:true,id:'fake',axes:p.axes||[0,0,0,0],buttons:Array.from({length:17},(_,k)=>({pressed:!!(p.down&&p.down.includes(k)),value:0}))});
"""
BLOCK_RELAY=r"""(route)=>route.abort()"""
@contextlib.contextmanager
def coop(w=1280,h=720,mobile=False,relay=False):
    for _ in range(600):
        try: os.mkdir(LOCK); break
        except FileExistsError: time.sleep(1)
    srv=S(('127.0.0.1',0),functools.partial(H,directory=ROOT)); threading.Thread(target=srv.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist","--autoplay-policy=no-user-gesture-required"])
            ctx=b.new_context(viewport={'width':w,'height':h},has_touch=mobile,is_mobile=mobile,device_scale_factor=2 if mobile else 1)
            ctx.add_init_script(FAKE_PADS)
            if not relay: ctx.route('**/phonepad-relay*/**',lambda r:r.abort())
            pg=ctx.new_page(); errs=[]
            pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
            pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/ogtd/coop.html",wait_until="domcontentloaded",timeout=120000)
            pg.wait_for_function('window.__coop',timeout=90000);pg.wait_for_timeout(500)
            pg.errs=errs
            yield pg
            b.close()
    finally:
        srv.shutdown()
        try: os.rmdir(LOCK)
        except OSError: pass

import mimetypes
LIVE='https://rj45thompson.github.io/anchor-demo/'
@contextlib.contextmanager
def live_coop(w,h,page='coop.html'):
    # the relay only hands out room codes to the live address, so the checkout is served under it (as couch.browser.mjs does)
    for _ in range(600):
        try: os.mkdir(LOCK); break
        except FileExistsError: time.sleep(1)
    try:
        with sync_playwright() as p:
            b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
            ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=w<1000,device_scale_factor=2 if w<1000 else 1)
            ctx.add_init_script(FAKE_PADS)
            def serve(route):
                rel=route.request.url[len(LIVE):].split('?')[0]
                if rel.endswith('/'): rel+='index.html'
                f=pathlib.Path(ROOT)/rel
                if f.is_file(): route.fulfill(status=200,body=f.read_bytes(),content_type=mimetypes.guess_type(str(f))[0] or 'application/octet-stream')
                else: route.fulfill(status=404,body='not found')
            ctx.route(LIVE+'ogtd/**',serve);ctx.route(LIVE+'gameui/**',serve);ctx.route(LIVE+'anim/**',serve);ctx.route(LIVE+'phonepad/**',serve);ctx.route(LIVE+'*.js',serve)
            pg=ctx.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:200]));pg.errs=errs
            pg.goto(LIVE+'ogtd/'+page,wait_until='domcontentloaded',timeout=60000)
            if page=='coop.html': pg.wait_for_function('window.__coop',timeout=90000)
            pg.wait_for_timeout(1500)
            yield pg
            b.close()
    finally:
        try: os.rmdir(LOCK)
        except OSError: pass

