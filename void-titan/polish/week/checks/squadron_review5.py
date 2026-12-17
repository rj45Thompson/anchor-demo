# Resume Squadron, fifth review: end (the end card takes no taps for its first 0.9 s), hand (the second thumb takes over
# flying when the first lifts), intro (a swipe during the opening keeps the plane on screen, shadow under it).
import http.server, socketserver, threading, functools, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
what = sys.argv[1]; bad = []
def ok(name, good, info=''):
    print(('ok   ' if good else 'FAIL ') + name + (' ' + str(info) if info != '' else ''))
    if not good: bad.append(name)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True)
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/games/resume-arkanoid.html'); pg.wait_for_timeout(4500)
    ev = pg.evaluate; ev("document.querySelector('#go').click()"); pg.wait_for_timeout(400)
    c = pg.context.new_cdp_session(pg)
    touch = lambda kind, pts: (c.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': pts}), pg.wait_for_timeout(150))
    if what == 'end':
        ev("intro=0;spawnQ=[];end(false)"); pg.wait_for_selector('#end:not(.hide)')
        r = ev("(()=>{const b=document.querySelector('#again').getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()")
        pg.touchscreen.tap(*r); pg.wait_for_timeout(250)
        ok('a tap as the card appears does not restart', ev("state==='over'"), ev('state'))
        pg.keyboard.press('Enter'); pg.wait_for_timeout(100)
        ok('Enter as the card appears does not restart', ev("state==='over'"), ev('state'))
        pg.wait_for_timeout(900); pg.touchscreen.tap(*r); pg.wait_for_timeout(300)
        ok('PLAY AGAIN works a second later', ev("state==='play'"), ev('state'))
    elif what == 'hand':
        ev("intro=0;spawnQ=[];inv=999"); pg.wait_for_timeout(300)
        one = {'x': 250, 'y': 300, 'id': 1}; two = {'x': 600, 'y': 300, 'id': 2}
        touch('touchStart', [one]); touch('touchStart', [one, two]); touch('touchEnd', [one])
        ok('the thumb still down is flying', ev('!!drag'))
        x0 = ev('ship.m.position.x')
        for i in range(1, 6): touch('touchMove', [{'x': 600 - i * 30, 'y': 300, 'id': 2}])
        x1 = ev('ship.m.position.x'); ok('and it moves the plane', x1 < x0 - 3, (x0, x1))
        touch('touchEnd', []); ok('lifting it lets go', ev('!drag'))
    elif what == 'intro':
        ev("intro=INTRO"); touch('touchStart', [{'x': 60, 'y': 300, 'id': 1}])
        for i in range(1, 9): touch('touchMove', [{'x': 60 + i * 95, 'y': 300, 'id': 1}])
        pg.wait_for_timeout(200)
        s = ev('({i:intro,x:ship.m.position.x,edge:W/2,sx:ship.s.position.x})')
        ok('still in the opening', s['i'] > 0, s)
        ok('the plane is on screen', abs(s['x']) <= s['edge'] - 1, s)
        ok('its shadow is with it', abs(s['sx'] - s['x'] - 1.4) < .2, s)
    b.close()
sys.exit(1 if bad else 0)
