"""A game in a hidden tab (another tab, the phone locked) makes no sound, and has it back on return.

    py -3 test/tab_hidden_check.py [game,game]

Each game is started on a sideways phone, the tab is hidden, and every AudioContext and <audio> element the page made
must be stopped; then shown again, and what was playing plays. Needs Playwright and Google Chrome.
"""
import functools, http.server, socketserver, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
ONLY = sys.argv[1].split(',') if len(sys.argv) > 1 else None
SPY = """(()=>{window.__acs=[];window.__audios=[];window.__hid=false;
 const C=window.AudioContext;if(C)window.AudioContext=class extends C{constructor(...a){super(...a);__acs.push(this)}};
 const A=window.Audio;window.Audio=function(s){const e=new A(s);__audios.push(e);return e};window.Audio.prototype=A.prototype;
 Object.defineProperty(document,'hidden',{get:()=>window.__hid,configurable:true});
 Object.defineProperty(document,'visibilityState',{get:()=>window.__hid?'hidden':'visible',configurable:true})})()"""
HIDE = "h=>{window.__hid=h;document.dispatchEvent(new Event('visibilitychange'))}"
STATE = "()=>({ctx:__acs.map(c=>c.state),audio:__audios.filter(a=>!a.paused).length})"


class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass


class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    request_queue_size = 128
    def handle_error(self, *a): pass


def boss(pg):
    pg.wait_for_function('window.__sbf&&window.__sbfHub', timeout=60000); pg.wait_for_timeout(600)
    pg.keyboard.press('Enter'); pg.wait_for_function('!document.querySelector("#gamemenu").hidden', timeout=30000)
    pg.evaluate("__sbfHub.open('gate')"); pg.wait_for_timeout(500)
    pg.locator('#bSolo').tap(); pg.wait_for_function('!document.querySelector("#select").hidden', timeout=20000)
    pg.locator('#bFight').tap(); pg.locator('#bsFight').tap(timeout=60000); pg.wait_for_function("__sbf.app.S&&__sbf.app.S.phase==='play'&&__sbf.app.S.t>2", timeout=90000)


def dos(pg):
    pg.locator('#start').tap(); pg.wait_for_function('window.__dos&&__dos.state().frames>100', timeout=90000)


def breakout(pg):
    pg.wait_for_selector('#go', timeout=60000); pg.locator('#sndBtn2').tap(); pg.locator('#go').tap()


def shatterbelt(pg):
    pg.locator('#playBtn').tap()


def tidewall(pg):
    pg.wait_for_function('window.__game', timeout=90000); pg.wait_for_timeout(800)
    pg.locator('canvas').first.tap()


def dragrace(pg):
    pg.wait_for_function("window.HOC&&HOC.state&&HOC.state.kind==='drag'&&getComputedStyle(document.getElementById('loading')).display==='none'", timeout=180000)
    pg.wait_for_timeout(800); pg.touchscreen.tap(422, 120)
    pg.evaluate("()=>{const b=document.getElementById('dftuego');if(b&&b.offsetParent)b.click();HOC.dragBot()}")


GAMES = {'bossripper': ('void-titan/?offline', boss), 'doom': ('games/doom/', dos), 'breakout': ('games/resume-arkanoid.html', breakout),
         'shatterbelt': ('shatterbelt/', shatterbelt), 'tidewall': ('tidewall/', tidewall), 'dragrace': ('dragrace/', dragrace)}

srv = S(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_address[1]}/'
bad = 0
with sync_playwright() as p:
    for name, (path, start) in GAMES.items():
        if ONLY and name not in ONLY: continue
        br = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
        c = br.new_context(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True)
        c.add_init_script(SPY); c.add_init_script("localStorage.setItem('sbf-title-seen','1')")
        c.route('https://script.google.com/**', lambda r: r.abort())
        pg = c.new_page()
        try:
            pg.goto(BASE + path); start(pg); pg.wait_for_timeout(3000)
            frame = pg.frames[0]
            before = frame.evaluate(STATE)
            frame.evaluate(HIDE, True); pg.wait_for_timeout(1500); hidden = frame.evaluate(STATE)
            frame.evaluate(HIDE, False); pg.touchscreen.tap(5, 200); pg.wait_for_timeout(1500); back = frame.evaluate(STATE)
            was = before['ctx'].count('running') or before['audio']
            quiet = 'running' not in hidden['ctx'] and not hidden['audio']
            again = back['ctx'].count('running') >= before['ctx'].count('running') and back['audio'] >= before['audio']
            ok = bool(was) and quiet and again
            what = f'playing {before}, hidden {hidden}, back {back}'
        except Exception as e:
            ok, what = False, str(e).split('\n')[0][:200]
        bad += not ok
        print(('ok   ' if ok else 'FAIL ') + name + '  ' + what, flush=True)
        br.close()
srv.shutdown()
print('all pass' if not bad else f'{bad} FAIL')
sys.exit(1 if bad else 0)
