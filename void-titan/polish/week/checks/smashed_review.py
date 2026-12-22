# Smashed TV, one item per argument: pause (switching away mid-show stops the show and its music until Resume), hud (on a phone with no
# controller the empty "push a stick to join" boxes are gone and nothing sits over the studio's room sign), keys (the phone's title card
# gives touch controls only; the desktop one keeps the keyboard). SHOTS=dir saves pictures.
import http.server, socketserver, threading, functools, pathlib, sys, os
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, *a): pass
srv = S(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
what = sys.argv[1]; SHOTS = os.environ.get('SHOTS'); bad = []
def ok(name, good, info=''):
    print(('ok   ' if good else 'FAIL ') + name + (' ' + str(info) if info != '' else ''))
    if not good: bad.append(name)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
    def page(w, h, touch):
        pg = b.new_page(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch)
        pg.add_init_script("window.__au=[];const P=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){if(!__au.includes(this))__au.push(this);return P.call(this)}")
        pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/swarmbreak/'); pg.wait_for_function('window.__swarm', timeout=60000); pg.wait_for_timeout(800)
        return pg
    def go(pg, touch):
        if touch and pg.viewport_size['height'] > pg.viewport_size['width']: pg.evaluate("dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',clientX:5,clientY:5}));document.querySelector('#go').click()")   # portrait phones show only the turn-sideways plate, so press the hidden Start directly
        else: (pg.tap if touch else pg.click)('#go')
        pg.wait_for_timeout(2500)
    if what == 'pause':
        pg = page(1280, 640, False); go(pg, False)
        q = '__swarm.queue.length + __swarm.foes.length*0'
        music = "__au.some(a=>a.loop&&!a.paused)"
        ok('running before', pg.evaluate("__swarm.state") == 'play')
        pg.evaluate("dispatchEvent(new Event('blur'))"); pg.wait_for_timeout(300)
        a = pg.evaluate(q); pg.wait_for_timeout(4000); z = pg.evaluate(q)
        ok('no one walks in while away', a == z, (a, z))
        ok('music is off while away', not pg.evaluate(music))
        ok('a Resume button', pg.locator('#go').is_visible() and pg.inner_text('#go').lower() == 'resume')
        if SHOTS: pg.screenshot(path=f'{SHOTS}/smashed-paused.png')
        if pg.locator('#go').is_visible():
            pg.click('#go'); pg.wait_for_timeout(4000)
            ok('the show goes on after Resume', pg.evaluate(q) != z and not pg.locator('#go').is_visible())
    else:
        for w, h, touch in ((844, 390, True), (412, 800, True), (1280, 640, False)):
            pg = page(w, h, touch); at = f'{w}x{h}: '
            if what == 'keys':
                t = pg.inner_text('#msg')
                ok(at + ('touch controls only' if touch else 'keyboard help kept'), (('Keyboard' not in t and 'WASD' not in t and 'thumb' in t) if touch else 'WASD' in t), t[:200])
                if SHOTS: pg.screenshot(path=f'{SHOTS}/smashed-keys-{w}.png')
            else:
                go(pg, touch)
                r = pg.evaluate("[...document.querySelectorAll('#hud div')].map(e=>{const b=e.getBoundingClientRect();return [b.left,b.right,e.innerText]})")
                if touch:
                    ok(at + 'no join boxes', not any('join' in x[2] for x in r), len(r))
                    if w > h: ok(at + 'the room sign is uncovered', not any(x[0] < w * .63 and x[1] > w * .37 for x in r), [(round(x[0]), round(x[1])) for x in r])
                else: ok(at + 'join boxes kept', sum('join' in x[2] for x in r) == 3)
                if SHOTS: pg.screenshot(path=f'{SHOTS}/smashed-hud-{w}.png')
            pg.close()
    b.close()
srv.shutdown()
sys.exit(1 if bad else 0)
