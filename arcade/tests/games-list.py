# The hall's GAMES list on an upright phone: every game says what it is, 2048 is in the back room, and the last game played is offered first.
#   py -3 arcade/tests/games-list.py
import functools, http.server, pathlib, socketserver, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, *a): pass
s = S(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=s.serve_forever, daemon=True).start()
bad = []
def ok(c, m):
    print(('ok   ' if c else 'FAIL ') + m, flush=True)
    if not c: bad.append(m)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 412, 'height': 915}, has_touch=True, is_mobile=True)
    def games():
        pg.goto(f'http://127.0.0.1:{s.server_address[1]}/arcade/?offline')
        pg.wait_for_function('window.__arcade&&__arcade.timing.ms!==null', timeout=90000)
        pg.evaluate("(()=>{const p=document.querySelector('#profile');if(p&&!p.hidden)document.querySelector('#pfGo').click()})()"); pg.wait_for_timeout(1500)
        pg.evaluate("document.querySelector('#hubGames').click()"); pg.wait_for_timeout(500)
    games()
    bare = pg.evaluate("""[...document.querySelectorAll('#amList button[data-cab], #amBack button[data-cab]')].filter(b=>b.dataset.cab!=='school'&&!b.querySelector('small')).map(b=>b.dataset.cab)""")
    ok(not bare, f'every game in the list says what it is {bare or ""}')
    ok(pg.evaluate("!!document.querySelector('#amBack [data-cab=\"2048\"]') && !document.querySelector('#amList [data-cab=\"2048\"]')"), '2048 is under Back room')
    ok(not pg.locator('#amLast').count(), 'nothing is offered before a game has been played')
    pg.evaluate("localStorage.setItem('arcade.last', 'tidewall')"); games()
    ok(pg.locator('#amLast').is_visible() and 'TIDEWALL' in pg.inner_text('#amLast').upper(), 'the last game played is offered first')
    # play-test 12-17: RESUME floated over the cards once the list was scrolled, and the tap meant for a card closed the list
    for w, h in ((412, 915), (915, 412)):
        pg.set_viewport_size({'width': w, 'height': h}); games()
        n = pg.evaluate("""(()=>{const out=[];let seen=0;const S=[document.querySelector('#amAll'),document.querySelector('#arcMenu .in')],P=S.find(e=>e.scrollHeight>e.clientHeight+4&&/auto|scroll/.test(getComputedStyle(e).overflowY));
            if(!P)return {seen:0,out:['the list does not scroll']};
            for(let y=0;y<=P.scrollHeight-P.clientHeight+60;y+=60){P.scrollTop=y;const v=P.getBoundingClientRect();
              for(const c of P.querySelectorAll('button[data-cab]')){const r=c.getBoundingClientRect();
                for(const py of [r.top+8,r.top+r.height/2,r.bottom-8]){const px=r.left+r.width/2;
                  if(py<Math.max(0,v.top)+1||py>Math.min(innerHeight,v.bottom)-1)continue; seen++;
                  const e=document.elementFromPoint(px,py);if(!e||!c.contains(e))out.push(c.dataset.cab+' under '+(e&&(e.id||e.tagName))+' at scroll '+y)}}}
            return {seen,out:out.slice(0,5)}})()""")
        ok(n['seen'] > 40 and not n['out'], f'{w}x{h}: every card that shows can be tapped, at any scroll {n}')
        pg.evaluate("document.querySelector('#amResume').click()"); pg.wait_for_timeout(300)
        r = pg.evaluate("(()=>{const r=document.querySelector('#home').getBoundingClientRect(),e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return [Math.round(r.width),Math.round(r.height),!!e&&e.id==='home',r.left>=0]})()")
        ok(r[0] >= 44 and r[1] >= 44 and r[2] and r[3], f'{w}x{h}: the home icon is a 44x44 tap target {r}')
        ok(pg.evaluate("[...document.querySelectorAll('#lobby .ltop > *')].every(e=>{const r=e.getBoundingClientRect();return !r.width||r.left>=0&&r.right<=innerWidth+1})"), f'{w}x{h}: everything in the top bar is on the screen')
    # play-test 12-17: a first visit on an iPhone drew the Add to Home Screen line over ENTER THE ARCADE
    for w, h in ((915, 412), (412, 915)):
        c = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1')
        q = c.new_page(); q.goto(f'http://127.0.0.1:{s.server_address[1]}/arcade/?offline')
        q.wait_for_function("window.__arcade&&__arcade.timing.ms!==null&&!!document.querySelector('#fsHint')", timeout=90000); q.wait_for_timeout(900)
        ok(q.evaluate("document.querySelector('#profile').hidden"), f'{w}x{h} iPhone, first visit: no profile card at the door (a guest walks in)')
        q.click('#lMe'); q.wait_for_function("!document.querySelector('#profile').hidden", timeout=5000); q.wait_for_timeout(600)   # the card, opened later (12-21: no longer the first screen)
        o = q.evaluate("(()=>{const a=document.querySelector('#fsHint').getBoundingClientRect(),b=document.querySelector('#pfGo').getBoundingClientRect();return a.right<=b.left||a.left>=b.right||a.bottom<=b.top||a.top>=b.bottom})()")
        ok(o, f'{w}x{h} iPhone, the full-screen hint is clear of the profile card button')
        c.close()
    b.close()
sys.exit(1 if bad else 0)
