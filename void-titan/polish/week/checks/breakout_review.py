# Resume Breakout review items, one per argument: shield (a phone is not told a second finger is the shield: that finger is the bomb sight),
# pill (TAP FOR FULL SCREEN does not sit on the name line of a landscape phone), keys (About on a phone names touch controls, not keys),
# esc (Escape closes About). SHOTS=dir also saves pictures at 844x390 and 412x800.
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
    touch = what != 'esc'
    for w, h in (((844, 390), (412, 800)) if SHOTS and touch else ((844, 390),)):
        pg = b.new_page(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch)
        pg.add_init_script("window.__banners=[]")
        pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/games/resume-arkanoid.html'); pg.wait_for_timeout(5500)
        def click(s): pg.evaluate("s=>document.querySelector(s).click()", s); pg.wait_for_timeout(900)
        def shot():
            if SHOTS: pg.screenshot(path=f'{SHOTS}/{what}-{w}.png')
        if what == 'pill':
            shot()
            r = pg.evaluate("""(()=>{const a=document.querySelector('#fsPrompt'),e=document.querySelector('#start .eyebrow');if(!a)return null;
              const f=x=>{const r=x.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom].map(Math.round)};return [f(a),f(e)]})()""")
            ok('the full-screen pill is on the page', r, r)
            if r:
                a, e = r; ok(f'{w}x{h}: the pill does not cover the name line', a[3] <= e[1] or a[1] >= e[3] or a[2] <= e[0] or a[0] >= e[2], r)
        elif what == 'keys':
            click('#aboutBtn'); shot()
            t = pg.evaluate("document.querySelector('#about').innerText")
            ok('About on a phone names no keys or mouse buttons', not any(x in t for x in ('WASD', 'mouse', 'Shift', 'Esc')), t[-330:-200])
            ok('About on a phone says how to bomb', 'second finger' in t.lower() and 'bomb' in t.lower())
        elif what == 'esc':
            click('#aboutBtn')
            vis = "!document.querySelector('#about').classList.contains('hide')"
            ok('About opened', pg.evaluate(vis))
            pg.keyboard.press('Escape'); pg.wait_for_timeout(700)
            ok('Escape closes About', not pg.evaluate(vis))
            ok('the game did not start or pause', pg.evaluate("state!=='play' && state!=='paused' && state!=='intro'"), pg.evaluate('state'))
        elif what == 'shield':
            click('#go'); pg.wait_for_timeout(1500)
            pg.evaluate("state=='intro'&&skipIntro()"); pg.wait_for_timeout(2500)
            pg.evaluate("window.banner=(f=>function(t){__banners.push(String(t));return f.apply(this,arguments)})(banner)")
            src = pg.evaluate("[...document.scripts].map(s=>s.textContent).join('\\n')")
            ok('no message on a phone promises a shield for a second finger', 'SECOND FINGER FOR SHIELD' not in src)
            pg.evaluate("banner('TURRETS ARMING - '+(typeof SHIELD_HOW==='string'?SHIELD_HOW:'HOLD A SECOND FINGER FOR SHIELD'))"); pg.wait_for_timeout(700); shot()
            ok('the phone message names the SHIELD button', pg.evaluate("__banners.some(t=>t.includes('SHIELD BUTTON'))"), pg.evaluate('__banners'))
        pg.close()
    b.close()
sys.exit(1 if bad else 0)
