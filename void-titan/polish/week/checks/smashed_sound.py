# Smashed TV sound, one item per argument: mute (a finger-sized SOUND button, remembered next visit), takes (kills take the three blast
# recordings in turn, not one sample), voice (pause and mute stop the announcer mid-sentence). SHOTS=dir saves pictures.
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
        pg.add_init_script("window.__au=[];window.__cut=0;const P=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){__au.push(this);return P.call(this)};speechSynthesis.cancel=()=>{__cut++};speechSynthesis.speak=()=>{}")
        pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/swarmbreak/'); pg.wait_for_function('window.__swarm', timeout=60000); pg.wait_for_timeout(800)
        return pg
    music = "__au.some(a=>a.loop&&!a.paused)"
    if what == 'mute':
        for w, h, touch in ((844, 390, True), (412, 800, True), (1280, 640, False)):
            pg = page(w, h, touch); at = f'{w}x{h}: '; act = pg.tap if touch else pg.click
            btn = pg.locator('#mute')
            if not btn.count() or not btn.is_visible(): ok(at + 'a sound button on the title card', False); pg.close(); continue
            r = btn.bounding_box(); ok(at + 'finger sized', r['height'] >= 40, r)
            act('#mute'); ok(at + 'says it is off', 'OFF' in btn.inner_text().upper())
            if SHOTS: pg.screenshot(path=f'{SHOTS}/smashed-mute-{w}.png')
            act('#go'); pg.wait_for_timeout(2500); ok(at + 'the show is silent', not pg.evaluate(music))
            pg.reload(); pg.wait_for_function('window.__swarm', timeout=60000)
            ok(at + 'still off next visit', 'OFF' in pg.inner_text('#mute').upper())
            act('#mute'); act('#go'); pg.wait_for_timeout(2500); ok(at + 'and comes back on', pg.evaluate(music))
            pg.close()
    elif what == 'takes':
        pg = page(1280, 640, False); pg.click('#go'); pg.wait_for_timeout(1500)
        got = pg.evaluate("""async()=>{const P=HTMLMediaElement.prototype,names=[];
          for(let i=0;i<9;i++){__au.length=0;__swarm.boomTest?__swarm.boomTest():0;names.push(...__au.map(a=>a.src.split('/').pop()));await new Promise(r=>setTimeout(r,160))}
          return names.filter(n=>/bombBlast/i.test(n))}""")
        ok('three different blasts', len(set(got)) == 3, got)
        ok('never the same one twice running', len(got) > 3 and all(a != z for a, z in zip(got, got[1:])), got)
    else:
        pg = page(1280, 640, False); pg.click('#go'); pg.wait_for_timeout(2500)
        a = pg.evaluate("__cut"); pg.evaluate("dispatchEvent(new Event('blur'))"); pg.wait_for_timeout(100)
        ok('pause cuts the announcer', pg.evaluate("__cut") > a)
        pg.click('#go'); pg.wait_for_timeout(300)
        a = pg.evaluate("__cut"); pg.keyboard.press('KeyM'); pg.wait_for_timeout(100)
        ok('mute cuts the announcer', pg.evaluate("__cut") > a)
    b.close()
srv.shutdown()
sys.exit(1 if bad else 0)
