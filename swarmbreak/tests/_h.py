# shared harness: serve the repo, take the browser lock, open the game in headless Chrome
import sys,os,threading,http.server,functools,socketserver,pathlib,time,contextlib
from playwright.sync_api import sync_playwright
ROOT=str(pathlib.Path(__file__).resolve().parents[2])
SHOTS=os.environ.get('SHOTS','C:/Users/r_jay/.claude/games-polish/for-rj')
LOCK='C:/Users/r_jay/.claude/games-polish/.browser-lock-mine'
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads=True
    def handle_error(self,*a): pass
@contextlib.contextmanager
def game(w=1280,h=720,mode=None,query=''):
    for _ in range(600):
        try: os.mkdir(LOCK); break
        except FileExistsError: time.sleep(1)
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
        try: os.rmdir(LOCK)
        except OSError: pass
