# Resume Squadron, third review: restart (past job 1 the pause menu's RESTART asks for a second tap), boss (a run lost to the Deadline says so),
# exit (Back to all projects is a finger-sized target). SHOTS=dir saves pictures.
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
        if what == 'restart':
            press = lambda: (ev("setPause(true)"), ev("document.querySelector('#restart').click()"), pg.wait_for_timeout(300))
            start(); ev("wave=9"); press()
            ok('one tap on RESTART at job 10 keeps the run', ev("state==='paused'&&wave===9"), ev("state+' '+wave"))
            txt = ev("document.querySelector('#restart').textContent"); ok('the button says what a second tap does', 'job 10' in txt, txt)
            if SHOTS: pg.screenshot(path=f'{SHOTS}/restart-{w}.png')
            ev("setPause(false);setPause(true)"); pg.wait_for_timeout(200)
            ok('resuming takes the question back', ev("document.querySelector('#restart').textContent==='RESTART'"))
            press(); press()
            ok('the second tap restarts', ev("state==='play'&&wave===0"), ev("state+' '+wave"))
            ev("intro=0;spawnQ=[]"); press()
            ok('on job 1 one tap restarts', ev("state==='play'"), ev('state'))
        elif what == 'boss':
            start(); ev("__g.toBoss();lives=1;inv=0;roll=0;hurt()"); pg.wait_for_timeout(2500)
            msg = ev("document.querySelector('#endMsg').textContent")
            ok('a run lost to the Deadline says the Deadline got you', 'Deadline' in msg, msg)
            ev("reset();intro=0;spawnQ=[];lives=1;inv=0;roll=0;hurt()"); pg.wait_for_timeout(2500)
            msg = ev("document.querySelector('#endMsg').textContent")
            ok('a run lost on job 1 still names the job', 'job 1 of 17' in msg, msg)
        elif what == 'exit':
            start(); ev("setPause(true)"); pg.wait_for_timeout(300)
            r = ev("(()=>{const b=document.querySelector('#pause a[href=\"../\"]').getBoundingClientRect();return [b.width,b.height,b.bottom]})()")
            ok('Back to all projects is a 40 px target', r[1] >= 40, r)
            ok('it is on the screen without scrolling', r[2] <= h, r)
            if SHOTS: pg.screenshot(path=f'{SHOTS}/exit-{w}.png')
        pg.close()
    b.close()
sys.exit(1 if bad else 0)
