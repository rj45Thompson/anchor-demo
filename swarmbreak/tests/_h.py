# shared harness: serve the repo, take the browser lock, open the game in headless Chrome
import sys,os,threading,http.server,functools,socketserver,pathlib,time,contextlib
from playwright.sync_api import sync_playwright
ROOT=str(pathlib.Path(__file__).resolve().parents[2])
SHOTS=os.environ.get('SHOTS','C:/Users/r_jay/.claude/games-polish/for-rj')
LOCK='C:/Users/r_jay/.claude/games-polish/.browser-lock-mine'
GP='C:/Users/r_jay/.claude/games-polish/';_turn=[None]
def acquire(job='swarmbreak tests',minutes=10):
    if os.environ.get('TURN_WRAPPED'): return   # run under turn.mjs: that already holds the browser turn
    raise SystemExit('browser tests must run under the turn queue: node C:/Users/r_jay/.claude/games-polish/turn.mjs run browser smashtv-lane "job" 10 -- py -3 <test>  (with TURN_WRAPPED=1 in the environment)')
    # old own-lock helper + the PC-wide BROWSER TURNS (GPU_TURNS.md): at most 2 test browsers at once; a turn is released by release()
    while True:
        try: os.mkdir(LOCK)
        except FileExistsError: time.sleep(5);continue
        for n in (1,2):
            d=f'{GP}browser-turn-{n}'
            try: os.mkdir(d)
            except FileExistsError: continue
            open(d+'/who.txt','w').write(f'session: Smashed TV lane (loop-guest)\njob: {job}\nstart: {time.strftime("%H:%M")}\nminutes: {minutes}\n');_turn[0]=d;return
        try: os.rmdir(LOCK)
        except OSError: pass
        time.sleep(30)
def release():
    d=_turn[0];_turn[0]=None
    if d:
        try: os.remove(d+'/who.txt')
        except OSError: pass
        try: os.rmdir(d)
        except OSError: pass
    try: os.rmdir(LOCK)
    except OSError: pass
import atexit;atexit.register(release)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads=True
    request_queue_size=256   # the default backlog of 5 refuses connections when the page fetches many sound files at once (seen as ERR_CONNECTION_REFUSED in phone-polish)
    def handle_error(self,*a): pass
@contextlib.contextmanager
def game(w=1280,h=720,mode=None,query=''):
    acquire()
    srv=S(('127.0.0.1',0),functools.partial(H,directory=ROOT)); threading.Thread(target=srv.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
            pg=b.new_page(viewport={'width':w,'height':h})
            pg.on('pageerror',lambda e:print('PAGEERR',str(e)[:200]));pg.on('console',lambda m:print('CONERR',m.text[:200]) if m.type=='error' else None)
            pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/{query}");pg.wait_for_function('window.__swarm',timeout=60000);pg.wait_for_timeout(800)
            if mode: pg.evaluate(f"__swarm.pickMode('{mode}')")
            yield pg
            b.close()
    finally:
        srv.shutdown()
        release()
