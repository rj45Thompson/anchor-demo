"""B70: the 'PLAY WITH CPU FRIENDS / ADD PHONES / BACK' screen and the join code under the QR square, 390x844 and 844x390:
the BACK button (and the other two) are at least 44 px high, the join code reads at 12 px or more and stays inside the QR box.   py -3 party/checks_alone.py"""
import functools, http.server, pathlib, socketserver, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[1]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, *a): pass
s = S(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=s.serve_forever, daemon=True).start()
bad = []
def ok(n, g, i=''):
    print(('ok   ' if g else 'FAIL ') + n, i)
    if not g: bad.append(n)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
    for W, H in ((390, 844), (844, 390)):
        ctx = b.new_context(viewport={'width': W, 'height': H}, has_touch=True, is_mobile=True, device_scale_factor=1); pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:120]))
        pg.goto(f'http://127.0.0.1:{s.server_address[1]}/party/index.html', wait_until='domcontentloaded'); pg.wait_for_timeout(2500)
        pg.evaluate("""()=>{for(const id of ['menu'])document.getElementById(id).hidden=true;const a=document.getElementById('alone');a.hidden=false;const q=document.getElementById('qrbox');q.hidden=false;document.getElementById('qrcode').textContent='ABCD';}""")
        pg.wait_for_timeout(400)
        r = pg.evaluate("""()=>{const r=(id)=>{const e=document.getElementById(id),b=e.getBoundingClientRect();return [Math.round(b.width),Math.round(b.height)]};
          const q=document.getElementById('qrbox').getBoundingClientRect(),c=document.getElementById('qrcode'),cb=c.getBoundingClientRect();
          return {back:r('aback'),cpu:r('acpu'),ph:r('aph'),font:parseFloat(getComputedStyle(c).fontSize),inside:cb.left>=q.left-0.5&&cb.right<=q.right+0.5&&cb.top>=q.top-0.5&&cb.bottom<=q.bottom+0.5,sw:c.scrollWidth<=c.clientWidth+1}}""")
        ok(f'{W}x{H}: BACK is at least 44 px high ({r["back"][0]}x{r["back"][1]})', r['back'][1] >= 44)
        ok(f'{W}x{H}: PLAY WITH CPU FRIENDS and ADD PHONES at least 44 px high ({r["cpu"][1]}, {r["ph"][1]})', r['cpu'][1] >= 44 and r['ph'][1] >= 44)
        ok(f'{W}x{H}: the join code reads at 12 px or more ({r["font"]:.1f} px)', r['font'] >= 12)
        ok(f'{W}x{H}: the join code stays inside the QR box and on one line', r['inside'] and r['sw'])
        ok(f'{W}x{H}: no page errors', not errs, errs[:2])
        pg.screenshot(path=f'C:/Users/r_jay/.claude/games-polish/for-rj/party_b70_{sys.argv[1] if len(sys.argv)>1 else "x"}_{W}x{H}.png')
        ctx.close()
    b.close()
if bad: print('FAILED', len(bad)); sys.exit(1)
print('PASS party alone screen')
