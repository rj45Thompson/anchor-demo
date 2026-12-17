# Sound on an iPhone, one game per argument: squadron, shatter. Safari there cannot decode Ogg Vorbis, so the page is opened as such a browser
# (canPlayType says no to ogg, every .ogg request fails, an iPhone user agent) and its music and effects must still load.
import http.server, socketserver, threading, functools, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, *a): pass
srv = S(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
what = sys.argv[1]; bad = []
def ok(name, good, info=''):
    print(('ok   ' if good else 'FAIL ') + name + (' ' + str(info) if info != '' else ''))
    if not good: bad.append(name)
INIT = """window.__au=[];window.__dec=0;
const P=HTMLMediaElement.prototype,c=P.canPlayType,pl=P.play;
P.canPlayType=function(t){return /ogg/i.test(t)?'':c.call(this,t)};
P.play=function(){__au.push(this);return pl.call(this)};
const B=BaseAudioContext.prototype,d=B.decodeAudioData;
B.decodeAudioData=function(...a){return d.apply(this,a).then(b=>{__dec++;return b})};"""
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
    pg = b.new_page(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True,
        user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1')
    pg.add_init_script(INIT)
    pg.route('**/*.ogg', lambda r: r.abort())
    base = f'http://127.0.0.1:{srv.server_address[1]}/'
    if what == 'squadron':
        pg.add_init_script("localStorage.setItem('bx_sound','on')")
        pg.goto(base + 'games/resume-arkanoid.html'); pg.wait_for_timeout(2500)
        for n in ('combat', 'musicBattle', 'musicVictory', 'gameOver'):
            pg.evaluate("n=>setMusic(n)", n)
            try: pg.wait_for_function("music.readyState>=2 && !music.error", timeout=6000); ok(n + ' loads', True)
            except Exception: ok(n + ' loads', False, pg.evaluate("music.src"))
        for n in ('shot', 'hitWall', 'warp', 'extra'):
            pg.evaluate("n=>{__au.length=0;play(n)}", n); pg.wait_for_timeout(900)
            ok(n + ' sounds', pg.evaluate("__au.length>0 && __au.every(a=>a.readyState>=2 && !a.error)"), pg.evaluate("__au.map(a=>a.src)"))
    else:
        pg.goto(base + 'shatterbelt/'); pg.wait_for_timeout(3500)
        got = pg.evaluate("""async()=>{const m=await import('./audio.js');const k=Object.values(m).find(v=>typeof v=='function'&&/^\\s*class/.test(v+''));
          const a=new k();await (a.unlock||a.start).call(a);for(let i=0;i<60&&__dec<10&&a.problems.length<9;i++)await new Promise(r=>setTimeout(r,150));
          return {n:Object.keys(a.buffers).length,music:!!a.buffers.music,problems:a.problems}}""")
        ok('all nine effects decode', got['n'] >= 10, got)
        ok('the music decodes', got['music'], got)
    b.close()
srv.shutdown()
sys.exit(1 if bad else 0)
