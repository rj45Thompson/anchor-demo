# B35 (sideways): the TAP FOR FULL SCREEN pill (arcade/fit.js picks a free spot or hides) must not lie on the start card's headline words, and the rule arrow and X must be touch targets of at least 44 px.
#   py -3 minebot/checks/fs-targets.py [screenshot-folder]        (prints the numbers; exit 1 if a rule is broken)
import functools, http.server, pathlib, socketserver, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
SHOTS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, *a): pass
s = S(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=s.serve_forever, daemon=True).start()
bad = []
def ok(n, g, i=''):
    print(('ok   ' if g else 'FAIL ') + n, i)
    if not g: bad.append(n)
RECTS = """(()=>{const r=e=>{if(!e)return null;const b=e.getBoundingClientRect();return b.width?{l:b.left,t:b.top,r:b.right,b:b.bottom}:null};
 const pill=document.getElementById('fsPrompt');const vis=pill&&getComputedStyle(pill).display!=='none'&&getComputedStyle(pill).visibility!=='hidden';
 const heads=[];for(const h of document.querySelectorAll('#cover .card h1,#cover .card h2')){const rg=document.createRange();rg.selectNodeContents(h);for(const q of rg.getClientRects())if(q.width>0)heads.push({l:q.left,t:q.top,r:q.right,b:q.bottom})}      // the words themselves, not the box
 return {pill:vis?r(pill):null,heads,card:r(document.querySelector('#cover .card'))}})()"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"])
    for W, H in ((844, 390), (667, 375)):
        ctx = b.new_context(viewport={'width': W, 'height': H}, has_touch=True, is_mobile=True, device_scale_factor=2)
        pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
        pg.goto(f'http://127.0.0.1:{s.server_address[1]}/minebot/index.html', wait_until='domcontentloaded'); pg.evaluate('localStorage.clear()'); pg.reload(wait_until='domcontentloaded')
        res = None
        for _ in range(30):
            pg.wait_for_timeout(300); res = pg.evaluate(RECTS)
            if res['pill'] and res['heads']: break
        pill, heads = res['pill'], res['heads']
        over = [h for h in heads if pill and pill['l'] < h['r'] and pill['r'] > h['l'] and pill['t'] < h['b'] and pill['b'] > h['t']]
        ok(f'{W}x{H}: the pill is up ({"yes" if pill else "NO"}) and does not touch the start card headline; pill {pill and {k: round(v) for k, v in pill.items()}}, headlines {[{k: round(v) for k, v in h.items()} for h in heads]}', bool(pill) and not over)
        if SHOTS: pg.screenshot(path=str(SHOTS / f'minebot_cover_{W}x{H}.png'))
        pg.click('#start'); pg.wait_for_timeout(1500)
        if pg.evaluate("!document.querySelector('.rule .mv button')||!document.querySelector('.rule .mv button').getBoundingClientRect().width"): pg.click('#rbtn'); pg.wait_for_timeout(900)      # the rules open from the cards button
        sizes = pg.evaluate("[...document.querySelectorAll('.rule .mv button')].map(b=>{const r=b.getBoundingClientRect();return [b.dataset.m,Math.round(r.width),Math.round(r.height)]})")
        small = [x for x in sizes if x[1] < 44 or x[2] < 44]
        ok(f'{W}x{H}: rule arrow and X are at least 44x44 px ({len(sizes)} buttons; smallest {min((min(x[1], x[2]) for x in sizes), default=0)} px) {small[:4]}', bool(sizes) and not small)
        if SHOTS: pg.screenshot(path=str(SHOTS / f'minebot_rules_{W}x{H}.png'))
        ok(f'{W}x{H}: no page errors', not errs, errs[:2])
        ctx.close()
    b.close()
if bad: print('FAILED', bad); sys.exit(1)
print('PASS fs-targets')
