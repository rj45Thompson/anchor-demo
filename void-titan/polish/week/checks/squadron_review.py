# Resume Squadron (games/resume-arkanoid.html) review items: win (a stray round cannot shoot you down after the Deadline is beaten),
# blast (the SHOT DOWN card waits until the last explosion has been seen), enter (Enter starts and plays again, but not from About). SHOTS=dir saves pictures.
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
        if what == 'win':
            start(); ev("__g.toBoss();boss.t=7"); pg.wait_for_timeout(800)
            ev("__g.finish()"); pg.wait_for_timeout(500)
            ok('the Deadline is going down', ev("boss&&boss.dying>0"))
            ev("lives=1;inv=0;roll=0;hurt()"); pg.wait_for_timeout(300)
            ok('a hit now does not end the run', ev("state==='play'||state==='won'"), ev('state'))
        elif what == 'blast':
            start(); ev("lives=1;inv=0;roll=0;hurt()"); pg.wait_for_timeout(450)
            ok('the run is over', ev("state==='over'"))
            ok('the card is not over the explosion after 0.45 s', not ev(card))
            if SHOTS: pg.screenshot(path=f'{SHOTS}/blast-{w}.png')
            pg.wait_for_timeout(2200)
            ok('the card is up after 2.6 s', ev(card))
            if SHOTS: pg.screenshot(path=f'{SHOTS}/card-{w}.png')
            ev("reset();intro=0;spawnQ=[];lives=1;inv=0;roll=0;hurt();reset()"); pg.wait_for_timeout(2600)
            ok('a card from the last run does not land on a new one', not ev(card) and ev("state==='play'"))
        elif what == 'enter':
            ev("document.querySelector('#aboutBtn').click()"); pg.keyboard.press('Enter'); pg.wait_for_timeout(400)
            ok('Enter does not start from About', ev("state==='menu'"), ev('state'))
            ev("document.querySelector('#aboutBack').click();document.activeElement.blur()"); pg.keyboard.press('Enter'); pg.wait_for_timeout(500)
            ok('Enter starts the game', ev("state==='play'"), ev('state'))
            ev("intro=0;spawnQ=[];end(false)"); pg.wait_for_timeout(300)
            pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
            ok('Enter does nothing before the card is up', ev("state==='over'"), ev('state'))
            pg.wait_for_timeout(2300); pg.keyboard.press('Enter'); pg.wait_for_timeout(500)
            ok('Enter plays again', ev("state==='play'"), ev('state'))
        pg.close()
    b.close()
sys.exit(1 if bad else 0)
