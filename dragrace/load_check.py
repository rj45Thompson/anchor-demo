"""py dragrace/load_check.py   (needs playwright and its Chromium; the three.js CDN, so the network)
dragrace/LOAD_FAILURE_NOTE.md, measured in a browser at 844x390 touch:
  - every .glb request aborted: a plain error with a Try again button shows (not 'Rolling the car to the strip' for ever); with the files let through again, Try again opens the strip
  - no WebGPU (navigator.gpu hidden): the lower-quality note is on the strip, and Got it keeps it away next visit
One ok/FAIL line a check, exit 1 on any FAIL."""
import functools, http.server, os, socketserver, sys, threading, time
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARGS = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True; allow_reuse_address = True
s = S(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); threading.Thread(target=s.serve_forever, daemon=True).start()
base = 'http://127.0.0.1:%d' % s.server_address[1]
bad = 0
def check(n, ok, d=''):
    global bad
    print(('ok   ' if ok else 'FAIL ') + n + ('  ' + d if d else '')); bad += not ok
READY = "()=>!!(window.HOC&&window.HOC.state&&window.HOC.state.kind==='drag'&&getComputedStyle(document.getElementById('loading')).display==='none')"
with sync_playwright() as p:
    b = p.chromium.launch(headless=True, args=ARGS)
    ctx = b.new_context(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True)
    ctx.add_init_script("try{localStorage.setItem('hoc.gearbox','paddles')}catch(e){}")
    pg = ctx.new_page(); pg.route('https://script.google.com/**', lambda r: r.abort())
    pg.route('**/*.glb', lambda r: r.abort())
    pg.goto(base + '/dragrace/')
    pg.wait_for_selector('#lerr:not([hidden]) #lretry', timeout=120000)
    txt = pg.inner_text('#lerr')
    check('failed .glb: a plain error with Try again', 'did not download' in txt and 'Try again' in txt, txt.replace('\n', ' | ')[:120])
    box = pg.evaluate("()=>{const r=document.getElementById('lretry').getBoundingClientRect();return [r.width,r.height]}")
    check('Try again is thumb sized', box[0] >= 56 and box[1] >= 56, str(box))
    pg.unroute('**/*.glb')
    pg.click('#lretry')
    try:
        pg.wait_for_function(READY, timeout=120000); ok = True
    except Exception: ok = False
    check('Try again, with the files back: the strip opens', ok and pg.evaluate("()=>document.getElementById('lerr').hidden"))
    ctx.close()
    ctx = b.new_context(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True)
    ctx.add_init_script("try{localStorage.setItem('hoc.gearbox','paddles')}catch(e){}; Object.defineProperty(navigator,'gpu',{get:()=>undefined})")
    pg = ctx.new_page(); pg.route('https://script.google.com/**', lambda r: r.abort())
    pg.goto(base + '/dragrace/'); pg.wait_for_function(READY, timeout=120000); time.sleep(1)
    vis = pg.evaluate("()=>{const e=document.getElementById('dgfx');return !!e&&!e.hidden&&e.getBoundingClientRect().height>0?e.innerText:null}")
    check('WebGL 2 (no WebGPU): the lower-quality note is on the strip', bool(vis) and 'WebGL 2' in vis, str(vis).replace('\n', ' '))
    pg.click('#dgfx button'); time.sleep(.2)
    check('Got it hides it and keeps it away next time', pg.evaluate("()=>document.getElementById('dgfx').hidden&&localStorage.getItem('dragrace.gfx')==='WebGL 2'"))
    ctx.close(); b.close()
sys.exit(1 if bad else 0)
