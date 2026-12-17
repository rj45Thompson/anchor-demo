# Drag Race's fourth review, on a phone, one case each: py -3 polish/week/checks/drag_review4.py how|menu|rotate|done
import http.server, socketserver, threading, functools, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]; case = sys.argv[1]
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
READY = "()=>!!(window.HOC&&window.HOC.state&&window.HOC.state.kind==='drag'&&getComputedStyle(document.getElementById('loading')).display==='none')"
bad = []
T = "()=>window.HOC.state.run.t"
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    pg = b.new_context(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True).new_page()
    pg.add_init_script('Element.prototype.requestFullscreen = Element.prototype.webkitRequestFullscreen = () => Promise.resolve()')
    pg.route('https://script.google.com/**', lambda r: r.abort())
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/dragrace/'); pg.wait_for_function(READY, timeout=180000); pg.wait_for_timeout(1500)
    def moves():
        a = pg.evaluate(T); pg.wait_for_timeout(1500); return pg.evaluate(T) - a
    if case == 'how':   # HOW TO DRIVE shows how to drive
        pg.tap('#dgear'); pg.wait_for_timeout(300); pg.tap('#dset [data-act="how"]'); pg.wait_for_timeout(600)
        seen = pg.evaluate("()=>{const e=document.getElementById('dftue'),b=document.getElementById('dftuego').getBoundingClientRect();if(e.hidden||!b.width)return false;const h=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);return !!h&&h.id==='dftuego'&&b.bottom<=innerHeight}")
        pg.screenshot(path=str(pathlib.Path(__import__('tempfile').gettempdir()) / 'drag_how.png'))
        if not seen: bad.append('after tapping HOW TO DRIVE there is no card of the controls with a button that can be tapped')
        else:
            pg.tap('#dftuego'); pg.wait_for_timeout(300)
            if not pg.evaluate("()=>document.getElementById('dftue').hidden"): bad.append('the card does not close')
    elif case == 'done':   # the garage's DONE is what a finger on it hits (BACK sat on top and left the game)
        pg.tap('#dgear'); pg.wait_for_timeout(300); pg.tap('#dset [data-act="garage"]'); pg.wait_for_timeout(600)
        h = pg.evaluate("()=>{const b=document.querySelector('#dgarage [data-close]').getBoundingClientRect();return [.3,.5,.7].map(k=>{const e=document.elementFromPoint(b.x+b.width/2,b.y+b.height*k);return e.id||('close' in e.dataset?'DONE':e.tagName)})}")
        if h != ['DONE'] * 3: bad.append('a finger on the garage\'s DONE hits ' + str(h))
    else:
        pg.tap('#dstart'); pg.wait_for_timeout(500)
        if not pg.evaluate('()=>window.HOC.state.armed'): bad.append('START did not arm')
        if case == 'menu':
            pg.tap('#dgear'); pg.wait_for_timeout(300)
            d = moves()
            if d > 0.2: bad.append(f'the run went on {d:.1f} s behind the settings sheet')
            pg.tap('#dset [data-act="garage"]'); pg.wait_for_timeout(300)
            d = moves()
            if d > 0.2: bad.append(f'the run went on {d:.1f} s behind the garage')
            pg.tap('#dgarage [data-close]'); pg.wait_for_timeout(300)
        else:
            pg.set_viewport_size({'width': 390, 'height': 844}); pg.wait_for_timeout(700)
            if pg.evaluate("()=>getComputedStyle(document.getElementById('rotate')).display") != 'flex': bad.append('no rotate card upright')
            d = moves()
            if d > 0.2: bad.append(f'the run went on {d:.1f} s behind the TURN SIDEWAYS card')
            pg.set_viewport_size({'width': 844, 'height': 390}); pg.wait_for_timeout(700)
        if moves() < 0.3: bad.append('the run does not go on once the screen is clear')
    b.close()
print(('FAIL ' + '; '.join(bad)) if bad else 'ok   ' + case); sys.exit(1 if bad else 0)
