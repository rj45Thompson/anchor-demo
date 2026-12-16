# The front page's review items, one per argument: pill (TAP FOR FULL SCREEN is not laid over the page), menu (a phone held sideways can
# read the contents list: at least 6 rows reachable in the menu at once), thumb (the arcade picture has no black strip baked under it),
# date (Updated says the day the page last changed, not a day typed in a month ago). SHOTS=dir saves pictures.
import http.server, socketserver, threading, functools, pathlib, sys, os, datetime
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
what = sys.argv[1]; SHOTS = os.environ.get('SHOTS'); bad = []
def ok(name, good, info=''):
    print(('ok   ' if good else 'FAIL ') + name + (' ' + str(info) if info != '' else ''))
    if not good: bad.append(name)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    for w, h in ((844, 390), (412, 800)):
        pg = b.new_page(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True)
        pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/'); pg.wait_for_timeout(1500)
        at = f'{w}x{h}: '
        if what == 'pill':
            ok(at + 'no full-screen pill over the page', pg.evaluate("(()=>{const e=document.querySelector('#fsPrompt');return !e||!e.getClientRects().length})()"))
        elif what == 'menu':
            if w > h:
                n = pg.evaluate("""(()=>{let box=document.querySelector('#tree');if(getComputedStyle(box).overflowY=='visible')box=document.querySelector('#menu');
                  const rows=[...document.querySelectorAll('#tree a.row')].filter(e=>e.getClientRects().length);
                  box.scrollTop+=rows[0].getBoundingClientRect().top-box.getBoundingClientRect().top;
                  const r=box.getBoundingClientRect(),f=document.querySelector('#menuFoot').getBoundingClientRect(),low=Math.min(r.bottom,f.top<r.bottom&&f.top>r.top?f.top:r.bottom);
                  return rows.filter(e=>{const q=e.getBoundingClientRect();return q.top>=r.top-1&&q.bottom<=low+1}).length})()""")
                ok(at + 'six or more contents rows in view after scrolling to them', n >= 6, n)
        elif what == 'thumb':
            dark = pg.evaluate("""(async()=>{const i=document.querySelector('.arcadetop img');await i.decode();const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;
              const g=c.getContext('2d');g.drawImage(i,0,0);const d=g.getImageData(0,0,c.width,c.height).data;let n=0;
              for(let y=c.height-1;y>=0;y--){let m=0;for(let x=0;x<c.width;x++){const k=(y*c.width+x)*4;m=Math.max(m,d[k],d[k+1],d[k+2])}if(m<40)n++;else break}return n})()""")
            ok(at + 'no black strip under the arcade picture', dark < 6, dark)
        else:
            t = pg.evaluate("document.querySelector('#menuFoot time').dateTime")
            want = datetime.date.fromtimestamp((ROOT / 'index.html').stat().st_mtime)
            ok(at + 'Updated is the day the page changed', abs((datetime.date.fromisoformat(t) - want).days) <= 1, f'{t} vs {want}')
        if SHOTS: pg.screenshot(path=f'{SHOTS}/{what}-{w}.png')
        pg.close()
    b.close()
sys.exit(1 if bad else 0)
