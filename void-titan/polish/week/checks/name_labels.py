# on a phone, no name tag may overlap a shop label or another name tag, at five spots along the street over 6 seconds
import http.server, socketserver, threading, functools, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
JS = """(()=>{const v=[...document.querySelectorAll('.hlabel,.ltag')].filter(e=>{const s=getComputedStyle(e);return s.display!=='none'&&s.visibility!=='hidden'&&+s.opacity>.05}).map(e=>({t:e.textContent.trim().slice(0,14),tag:e.classList.contains('ltag'),r:e.getBoundingClientRect()}));
 const bad=[];for(let i=0;i<v.length;i++)for(let j=i+1;j<v.length;j++){const a=v[i],b=v[j];if(!a.tag&&!b.tag)continue;const x=Math.min(a.r.right,b.r.right)-Math.max(a.r.left,b.r.left),y=Math.min(a.r.bottom,b.r.bottom)-Math.max(a.r.top,b.r.top);if(x>3&&y>3)bad.push(a.t+' / '+b.t)}return bad})()"""
total, worst = 0, []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True)
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/void-titan/?offline'); pg.wait_for_function('window.__sbfHub', timeout=60000); pg.wait_for_timeout(2500)
    for _ in range(12):
        if not pg.evaluate("document.querySelector('#lobby').hidden"): break
        pg.keyboard.press('KeyE'); pg.wait_for_timeout(1500)
    pg.wait_for_timeout(3000)
    for x in (0, -9, 9, -18, 18):
        pg.evaluate(f"window.__sbfLobby.place({x},-1,3.14)"); pg.wait_for_timeout(600)
        for _ in range(3):
            pg.wait_for_timeout(400); bad = pg.evaluate(JS); total += len(bad); worst = bad if len(bad) > len(worst) else worst
    b.close()
print(('ok   ' if total == 0 else 'FAIL ') + f'{total} name overlaps over 15 samples {worst[:4]}'); sys.exit(0 if total == 0 else 1)
