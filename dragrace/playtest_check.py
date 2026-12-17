"""py dragrace/playtest_check.py [red,card,upright] [--shots DIR]   What the 12-17 play-test found, on a touch phone in a real browser:
  red      gas held before the green: the FAIL is on screen within a second of leaving
  card     a finished run that makes the top ten: the slip opens at its verdict (the name box does not scroll it) and no keyboard is called up
  upright  412 x 915: none of the ten shift lights is under a button
The shared board is answered here (empty), so nothing is read from or sent to the real one. One ok/FAIL line a check, exit 1 on any FAIL."""
import functools, http.server, os, socketserver, sys, threading, time
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, *a): pass
args = sys.argv[1:]
shots = None
if '--shots' in args:
    i = args.index('--shots'); shots = args[i + 1]; del args[i:i + 2]; os.makedirs(shots, exist_ok=True)
want = args[0].split(',') if args else ['red', 'card', 'upright']
s = S(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); threading.Thread(target=s.serve_forever, daemon=True).start()
BASE = os.environ.get('PLAYTEST_URL', 'http://127.0.0.1:%d' % s.server_address[1]).rstrip('/')   # PLAYTEST_URL: the same checks on the live site
READY = "()=>!!(window.HOC&&window.HOC.state&&window.HOC.state.kind==='drag'&&getComputedStyle(document.getElementById('loading')).display==='none')"
bad = 0
def check(ok, what):
    global bad; bad += not ok; print(('ok   ' if ok else 'FAIL ') + what, flush=True)
def shot(pg, name):
    if shots: pg.screenshot(path=os.path.join(shots, name + '.png'))
def board(route):
    route.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}, body='{"rows":[]}')
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist'])
    def open_strip(w, h):
        c = b.new_context(viewport={'width': w, 'height': h}, is_mobile=True, has_touch=True)
        c.add_init_script("try{localStorage.setItem('hoc.ftue.strip','1');localStorage.setItem('hoc.coach.paddles','1');localStorage.setItem('dragrace.upright','1')}catch(e){}")
        c.route('https://script.google.com/**', board)
        pg = c.new_page()
        pg.goto(BASE + '/houseofcars/index.html?drag=only')
        pg.wait_for_function(READY, timeout=180000); time.sleep(3)
        return c, pg
    if 'red' in want:
        c, pg = open_strip(915, 412)
        pg.evaluate("""()=>{ window.__t={}; const loop=()=>{ const r=window.HOC.state, now=performance.now();
          if(r.run.leave!==null && !window.__t.leave) window.__t.leave=now;
          if(!document.getElementById('dfail').hidden && !window.__t.fail) { window.__t.fail=now; window.__t.done=r.run.done; }
          requestAnimationFrame(loop)}; loop(); }""")
        pg.locator('#dstart').tap(); time.sleep(0.3)
        pg.evaluate("document.getElementById('dgas').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerId:7,pointerType:'touch',isPrimary:true}))")
        pg.wait_for_function('window.__t.leave', timeout=30000)
        check(pg.evaluate('window.HOC.state.run.foul'), 'gas at once is a red light')
        time.sleep(1.4); shot(pg, 'red-1s')
        t = pg.evaluate('window.__t')
        dt = (t['fail'] - t['leave']) / 1000 if t.get('fail') else None
        check(dt is not None and dt <= 1.0 and not t.get('done'), 'the foul is on screen within a second of leaving early' + (' (%.2f s)' % dt if dt is not None else ' (nothing after 1.4 s)'))
        if dt is not None:
            check('red light' in pg.inner_text('#dfail').lower() and pg.locator('#dfailr').is_visible(), 'it says Red light and offers RESTART')
            pg.locator('#dfailr').tap()
            pg.wait_for_function("()=>window.HOC.state.run.leave===null && !window.HOC.state.over && document.getElementById('dfail').hidden", timeout=60000)
            check(True, 'RESTART stages a new run')
        c.close()
    if 'card' in want:
        c, pg = open_strip(915, 412)
        pg.evaluate('window.HOC.dragBot()')
        pg.locator('#dbform').wait_for(state='visible', timeout=120000); time.sleep(0.8); shot(pg, 'card')
        m = pg.evaluate("""()=>{ const s=document.getElementById('dslip'), v=s.querySelector('.verdict'), a=s.getBoundingClientRect(), b=v&&v.querySelector('b').getBoundingClientRect();
          const hit=b&&document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);
          return {top:s.scrollTop, seen:!!b&&b.top>=a.top&&b.bottom<=Math.min(a.bottom,innerHeight)&&!!hit&&v.contains(hit), focus:document.activeElement&&document.activeElement.id} }""")
        check(m['top'] == 0, 'the slip opens unscrolled with the name box up (scrollTop %s)' % m['top'])
        check(m['seen'], 'WIN / LOSE is on screen when the slip opens')
        check(m['focus'] != 'dbname', 'a touch screen is not put into the name box')
        c.close()
    if 'upright' in want:
        c, pg = open_strip(412, 915)
        def lights(when):
            m = pg.evaluate("""()=>{ const out=[], L=[...document.querySelectorAll('#dleds i')].map(e=>e.getBoundingClientRect());
              const seen=(e)=>{ for(let q=e;q&&q!==document.documentElement;q=q.parentElement){const c=getComputedStyle(q); if(c.display==='none'||c.visibility==='hidden'||+c.opacity<0.05) return false;} return true; };
              for(const e of document.querySelectorAll('button,a,.pill,#fsPrompt,#dpanel,#dtrac,#dtree')){ if(!seen(e)) continue; const r=e.getBoundingClientRect(); if(r.width<2||r.height<2) continue;
                const n=L.filter(l=>r.left<l.right&&r.right>l.left&&r.top<l.bottom&&r.bottom>l.top).length; if(n) out.push((e.id||e.textContent.trim().slice(0,20))+' over '+n); }
              return {n:L.filter(l=>l.width>2&&l.left>=0&&l.right<=innerWidth&&l.top>=0).length, out} }""")
            check(m['n'] == 10 and not m['out'], 'upright, %s: all ten shift lights are clear %s' % (when, m['out'] or ''))
        lights('staged'); shot(pg, 'upright-staged')
        pg.evaluate('window.HOC.dragBot()'); pg.wait_for_function('window.HOC.state.run.leave!==null', timeout=40000); time.sleep(1.5)
        lights('running'); shot(pg, 'upright-running')
        c.close()
    b.close()
sys.exit(1 if bad else 0)
