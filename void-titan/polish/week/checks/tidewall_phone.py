# Tidewall on a touch phone: the title asks for a tap, and on the join screen CONTROLS & CREDITS covers no seat card
import http.server, socketserver, threading, functools, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
SPY = "window.__txt=[];const f=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(t,x,y){window.__txt.push([String(t),x,y,this.canvas.width,this.canvas.height]);if(window.__txt.length>4000)window.__txt.splice(0,2000);return f.apply(this,arguments)}"
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--enable-unsafe-webgpu', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 844, 'height': 351}, has_touch=True, is_mobile=True); pg.add_init_script(SPY)
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/tidewall/'); pg.wait_for_timeout(45000)
    title = {t[0] for t in pg.evaluate('window.__txt')}
    pg.touchscreen.tap(422, 215); pg.wait_for_timeout(5000)
    pg.evaluate('window.__txt=[]'); pg.wait_for_timeout(1500)
    join = pg.evaluate('window.__txt')
    btn = pg.evaluate("(()=>{const e=document.querySelector('.infoopen');if(!e)return null;const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]})()")
    cards = pg.evaluate("(()=>{const c=[...document.querySelectorAll('canvas')].pop();return [c.width/c.getBoundingClientRect().width]})()")
    pg.screenshot(path=str(pathlib.Path(__import__("tempfile").gettempdir()) / "tidewall_phone.png"))
    b.close()
k = cards[0]
under = [t for t, x, y, w, h in join if btn and btn[0] - 4 <= x / k <= btn[2] + 4 and btn[1] - 4 <= y / k <= btn[3] + 4]
tap = any('TAP' in t for t in title); press = any('PRESS ANY' in t for t in title)
good = tap and not press and btn is not None and not under and btn[1] < 30
print(('ok   ' if good else 'FAIL ') + f'title says tap: {tap}, says press any button: {press}; join button {btn}; canvas text under it: {sorted(set(under))[:4]}'); sys.exit(0 if good else 1)
