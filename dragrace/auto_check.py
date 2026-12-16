"""py dragrace/auto_check.py [shot.png]   While the car runs, at 1280x720, nothing shows behind or beside the AUTO badge."""
import functools, http.server, os, socketserver, sys, threading, time
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, *a): pass
s = S(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); threading.Thread(target=s.serve_forever, daemon=True).start()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    pg.goto('http://127.0.0.1:%d/houseofcars/index.html?drag=only' % s.server_address[1])
    pg.wait_for_function("()=>!!(window.HOC&&window.HOC.state&&window.HOC.state.kind==='drag'&&getComputedStyle(document.getElementById('loading')).display==='none')", timeout=180000); time.sleep(3)
    pg.evaluate("document.querySelector('#dstart').click()"); pg.keyboard.press('Space')
    pg.wait_for_function("()=>window.HOC.state.run.green!==null", timeout=40000)
    pg.keyboard.down('KeyW'); time.sleep(2.5)
    bad = pg.evaluate("""()=>{ const a=document.querySelector('#auto'); if(!a||!a.getClientRects().length) return ['AUTO is not on screen'];
      const r=a.getBoundingClientRect(), out=[];
      for(const e of document.querySelectorAll('body *')){ if(e===a||a.contains(e)||e.contains(a)||e.tagName==='CANVAS') continue;
        let ok=true; for(let q=e;q&&q!==document.body;q=q.parentElement){const c=getComputedStyle(q); if(c.display==='none'||c.visibility==='hidden'||+c.opacity<0.05){ok=false;break;}}
        if(!ok) continue; const c=getComputedStyle(e);
        const paints = c.backgroundColor!=='rgba(0, 0, 0, 0)' || parseFloat(c.borderTopWidth)>0 || [...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());
        if(!paints) continue; const b=e.getBoundingClientRect();
        if(b.width<2||b.width>500||b.height>120) continue;
        if(Math.min(r.right,b.right)-Math.max(r.left,b.left)>2 && Math.min(r.bottom,b.bottom)-Math.max(r.top,b.top)>2) out.push((e.id?'#'+e.id:e.tagName+'.'+e.className)+' "'+e.textContent.trim().slice(0,30)+'"'); }
      return out; }""")
    if len(sys.argv) > 1: pg.screenshot(path=sys.argv[1], clip={'x': 0, 'y': 0, 'width': 340, 'height': 90})
    b.close()
print('ok   nothing shares the AUTO badge\'s place' if not bad else 'FAIL under or over AUTO: ' + '; '.join(bad)); sys.exit(1 if bad else 0)
