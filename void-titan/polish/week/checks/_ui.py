# shared harness for the Boss Ripper UI checks: static server on the repo root + one playwright page per viewport
import http.server, socketserver, threading, functools, pathlib, sys, os
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
SHOTS = os.environ.get('BOSSUI_SHOTS', 'C:/Users/r_jay/AppData/Local/Temp/claude/s/294370288184/scratchpad/bossui')
os.makedirs(SHOTS, exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
def serve():
    srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv.server_address[1]
VIEWS = {'land': dict(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True),
         'port': dict(viewport={'width': 412, 'height': 800}, is_mobile=True, has_touch=True),
         'desk': dict(viewport={'width': 1280, 'height': 720})}
def page(p, port, view, query='?offline'):
    b = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    ctx = b.new_context(**VIEWS[view]); pg = ctx.new_page()
    pg.add_init_script("Object.defineProperty(navigator,'webdriver',{get:()=>false})")
    pg.goto(f'http://127.0.0.1:{port}/void-titan/{query}'); pg.wait_for_function('window.__sbfHub', timeout=60000); pg.wait_for_timeout(2000)
    return b, pg
def show(pg, *ids, hud=False):
    pg.evaluate("([ids,hud])=>{for(const c of document.querySelectorAll('.card'))if(c.id!=='rot')c.hidden=!ids.includes(c.id);const h=document.querySelector('#hud');if(h)h.hidden=!hud}", [list(ids), hud])
    pg.wait_for_timeout(500)
