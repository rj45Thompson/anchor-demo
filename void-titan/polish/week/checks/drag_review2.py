# Drag Race's second review, one case each: py -3 polish/week/checks/drag_review2.py neutral|garage|blur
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
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    pg = b.new_context(viewport={'width': 1280, 'height': 640}).new_page()
    pg.route('https://script.google.com/**', lambda r: r.abort())
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/dragrace/'); pg.wait_for_function(READY, timeout=180000); pg.wait_for_timeout(1500)
    pg.evaluate("()=>{const b=document.getElementById('dftuego'); if(b && b.offsetParent) b.click()}"); pg.wait_for_timeout(700)
    if case == 'neutral':   # manual gearbox: N takes it out of gear, as the controls line says
        if not pg.evaluate('()=>window.HOC.state.clutchMode'):
            pg.keyboard.press('g'); pg.wait_for_function('()=>window.HOC.state.clutchMode', timeout=120000); pg.wait_for_function(READY, timeout=120000); pg.wait_for_timeout(2500)
        pg.evaluate('()=>{const p=window.HOC.state.pedal; p.wheel=true; p.depth=1}'); pg.keyboard.press('1'); pg.wait_for_timeout(500)
        if pg.evaluate('()=>window.HOC.state.gate.gear') != 1: bad.append('key 1 did not select first (setup)')
        pg.evaluate('()=>{const p=window.HOC.state.pedal; p.wheel=true; p.depth=1}'); pg.keyboard.press('n'); pg.wait_for_timeout(500)
        g = pg.evaluate('()=>window.HOC.state.gate.gear')
        if g != 0: bad.append(f'N was pressed with the clutch in and the car is still in gear {g}')
    elif case == 'garage':   # with the garage open, Space starts no race and Esc shuts it, also after a tab was picked
        pg.click('#ggarage'); pg.wait_for_timeout(600)
        pg.click('#dgarage [data-tab="up"]'); pg.wait_for_timeout(400)
        pg.keyboard.press('Space'); pg.wait_for_timeout(500)
        if pg.evaluate('()=>!!window.HOC.state.armed'): bad.append('Space started the race behind the open garage')
        pg.keyboard.press('Escape'); pg.wait_for_timeout(400)
        if pg.evaluate("()=>!document.getElementById('dgarage').hidden"): bad.append('Esc does not shut the garage after UPGRADES was picked')
    else:   # gas held when the window loses focus is let go (its keyup never comes)
        pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
        pg.keyboard.down('w'); pg.wait_for_timeout(900)
        a = pg.evaluate('()=>window.HOC.state.throttle||0')
        if a < 0.3: bad.append(f'holding W gave throttle {a} (setup)')
        pg.evaluate("()=>window.dispatchEvent(new Event('blur'))"); pg.wait_for_timeout(1500)
        z = pg.evaluate('()=>window.HOC.state.throttle||0')
        if z > 0.1: bad.append(f'the window lost focus 1.5 s ago and the gas is still at {z:.2f}')
    b.close()
print(('FAIL ' + '; '.join(bad)) if bad else 'ok   ' + case); sys.exit(1 if bad else 0)
