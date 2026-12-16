"""py dragrace/first_race.py   A new player's first race: driven cleanly (shifting 0.18 s after the light) it is won; mashed, it is lost."""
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
READY = "()=>!!(window.HOC&&window.HOC.state&&window.HOC.state.kind==='drag'&&getComputedStyle(document.getElementById('loading')).display==='none')"
BOT = """(who)=>{ let last=0, armed=0; const key=(t)=>dispatchEvent(new KeyboardEvent(t,{key:'e',code:'KeyE'}));
 const press=()=>{key('keydown');key('keyup')};
 const loop=()=>{ const r=window.HOC.state; if(r.over) return; const now=performance.now();
  if(who==='masher'){ if(r.run.green!==null && now-last>500){ last=now; press(); } }
  else { const fl=document.querySelector('#dleds i.flash'), g=r.v.trans.target; if(!fl&&r.v.trans.current===g) armed=g;
    if(fl&&armed===g&&r.v.trans.current===g){ armed=-1; setTimeout(press,180);} }
  requestAnimationFrame(loop)}; loop(); }"""
bad = 0
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist'])
    for who, want in (('clean', 'v-win'), ('masher', 'v-lose')):
        c = b.new_context(viewport={'width': 1280, 'height': 720}); pg = c.new_page()
        pg.goto('http://127.0.0.1:%d/houseofcars/index.html?drag=only' % s.server_address[1])
        pg.wait_for_function(READY, timeout=180000); time.sleep(3)
        pg.click('#dstart'); pg.wait_for_function('window.HOC.state.run.green!==null', timeout=40000); time.sleep(0.25)
        if who == 'masher':
            quiet = not pg.locator('#dnudge').is_visible(); time.sleep(4.5)
            said = pg.inner_text('#dnudge') if pg.locator('#dnudge').is_visible() else ''
            ok = quiet and 'HOLD W' in said.upper(); bad += not ok
            print(('ok   ' if ok else 'FAIL ') + f'green with no gas: quiet at first, then says {said!r}', flush=True)
        pg.evaluate(BOT, who); pg.keyboard.down('KeyW')
        pg.locator('#dslip .verdict').wait_for(state='visible', timeout=120000)
        got = pg.evaluate("document.querySelector('#dslip .verdict').className"); txt = pg.inner_text('#dslip .verdict').replace('\n', ' ')
        ok = want in got; bad += not ok
        if who == 'masher':
            why = 'too early' in txt; bad += not why
            print(('ok   ' if why else 'FAIL ') + 'the loss says the shifts were early', flush=True)
        print(('ok   ' if ok else 'FAIL ') + f'first race, {who}: {txt[:120]}', flush=True)
        c.close()
    b.close()
sys.exit(1 if bad else 0)
