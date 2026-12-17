# Drag Race's fifth review, on a phone, one case each: py -3 polish/week/checks/drag_review5.py thumb|auto|back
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
    if case == 'back': pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/void-titan/polish/week/LOOP.md')
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/dragrace/'); pg.wait_for_function(READY, timeout=180000); pg.wait_for_timeout(1500)
    def moves():
        a = pg.evaluate(T); pg.wait_for_timeout(1500); return pg.evaluate(T) - a
    sheet = lambda i: pg.evaluate("i=>!document.getElementById(i)||document.getElementById(i).hidden", i)
    if case == 'thumb':   # MENU opens while the other thumb holds the gas
        c = pg.context.new_cdp_session(pg)
        def mid(i): r = pg.evaluate("i=>{const r=document.getElementById(i).getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}", i); return {'x': r[0], 'y': r[1]}
        g = {**mid('dgas'), 'id': 1}; m = {**mid('dgear'), 'id': 2}
        c.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [g]}); pg.wait_for_timeout(250)
        if not pg.evaluate("()=>document.getElementById('dgas').classList.contains('on')"): bad.append('the first thumb is not on the gas')
        c.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [g, m]}); pg.wait_for_timeout(120)
        c.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': [m]}); pg.wait_for_timeout(500)
        if sheet('dset'): bad.append('MENU does nothing while the other thumb holds the gas')
        c.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); pg.wait_for_timeout(400)
        if sheet('dset'): bad.append('the sheet is not open after both thumbs lift')
        else:
            pg.tap('#dset [data-act="close"]'); pg.wait_for_timeout(300)
            pg.tap('#dgear'); pg.wait_for_timeout(300)
            if sheet('dset'): bad.append('a plain tap on MENU no longer opens it')
    elif case == 'auto':   # an AUTO run waits behind MENU too
        pg.tap('#auto'); pg.wait_for_timeout(800)
        if not pg.evaluate('()=>window.HOC.state.selfDrive'): bad.append('AUTO did not take over')
        if moves() < 0.3: bad.append('the AUTO run is not running')
        pg.tap('#dgear'); pg.wait_for_timeout(300)
        d = moves()
        if d > 0.2: bad.append(f'the AUTO run went on {d:.1f} s behind the settings sheet')
        pg.tap('#dset [data-act="close"]'); pg.wait_for_timeout(300)
        if moves() < 0.3: bad.append('the AUTO run does not go on once the sheet is shut')
    else:   # the phone's Back shuts the menu or the garage; with nothing open it still leaves
        def back(what, i):
            pg.evaluate('history.back()'); pg.wait_for_timeout(1200)
            if '/houseofcars/' not in pg.url: bad.append(f'Back with {what} open left the game'); return False
            if not sheet(i): bad.append(f'Back did not shut {what}'); return False
            return True
        pg.tap('#dgear'); pg.wait_for_timeout(500)
        if back('the settings sheet', 'dset'):
            pg.tap('#dgear'); pg.wait_for_timeout(300); pg.tap('#dset [data-act="garage"]'); pg.wait_for_timeout(700)
            if back('the garage', 'dgarage'):
                pg.tap('#dgear'); pg.wait_for_timeout(400); pg.tap('#dset [data-act="close"]'); pg.wait_for_timeout(900)
                pg.evaluate('history.back()'); pg.wait_for_timeout(1500)
                if '/houseofcars/' in pg.url: bad.append('with nothing open, one Back no longer leaves the game')
    b.close()
print(('FAIL ' + '; '.join(bad)) if bad else 'ok   ' + case); sys.exit(1 if bad else 0)
