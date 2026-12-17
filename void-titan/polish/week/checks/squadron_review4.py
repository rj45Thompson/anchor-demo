# Resume Squadron, fourth review: blur (another window pauses the run), thumb (PAUSE works while the other thumb is flying),
# music (resuming during the Deadline's death keeps the battle music off). SHOTS=dir saves pictures.
import http.server, socketserver, threading, functools, pathlib, sys, os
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
    b = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    for w, h in (((844, 390), (1280, 640)) if SHOTS else ((844, 390),)):
        pg = b.new_page(viewport={'width': w, 'height': h}, has_touch=w < 1000, is_mobile=w < 1000)
        pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/games/resume-arkanoid.html'); pg.wait_for_timeout(4500)
        ev = pg.evaluate; card = "!document.querySelector('#end').classList.contains('hide')"
        def start(): ev("document.querySelector('#go').click()"); ev("intro=0;spawnQ=[]"); pg.wait_for_timeout(500)
        if what == 'blur':
            start(); ev("dispatchEvent(new Event('blur'))"); pg.wait_for_timeout(300)
            ok('clicking into another window pauses the run', ev("state==='paused'"), ev('state'))
            ok('the pause menu is up', ev("!document.querySelector('#pause').classList.contains('hide')"))
        elif what == 'thumb':
            start(); c = pg.context.new_cdp_session(pg)
            touch = lambda kind, pts: (c.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': pts}), pg.wait_for_timeout(120))
            r = ev("(()=>{const b=document.querySelector('#pauseBtn').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()")
            one = {'x': 300, 'y': 300, 'id': 1}; two = {'x': r[0], 'y': r[1], 'id': 2}
            touch('touchStart', [one]); ok('a thumb is flying the plane', ev('!!drag'))
            touch('touchStart', [one, two]); touch('touchEnd', [one]); pg.wait_for_timeout(300)
            ok('PAUSE works for the other thumb', ev("state==='paused'"), ev('state'))
            touch('touchEnd', []); ev("setPause(false)"); pg.wait_for_timeout(700)
            touch('touchStart', [two]); touch('touchEnd', []); pg.wait_for_timeout(500)
            ok('PAUSE still works, once, for a single tap', ev("state==='paused'"), ev('state'))
        elif what == 'music':
            start(); ev("muted=false;__g.toBoss();boss.t=7"); pg.wait_for_timeout(500)
            ev("music.play=function(){window.played=1;return Promise.resolve()};__g.finish();music.pause();window.played=0;setPause(true);setPause(false)"); pg.wait_for_timeout(300)
            ok('resuming while the Deadline goes down keeps the battle music off', ev('!window.played'))
            ev("reset();intro=0;setMusic('combat')"); ev("music.play=function(){window.played=1;return Promise.resolve()};window.played=0;muted=false;setPause(true);setPause(false)")
            ok('resuming a normal job brings the music back', ev('window.played===1'))
        pg.close()
    b.close()
sys.exit(1 if bad else 0)
