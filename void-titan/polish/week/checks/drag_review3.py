# Drag Race's third review, one case each: py -3 polish/week/checks/drag_review3.py key|test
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
    pg.click('#ggarage'); pg.wait_for_timeout(600)
    if case == 'key':   # the key the nitrous upgrade tells you to press is the key that fires it
        pg.click('#dgarage [data-tab="up"]'); pg.wait_for_timeout(400)
        t = pg.inner_text('#dgarage .gl')
        if 'Press N ' in t: bad.append('the upgrade says Press N; N is the radio (neutral on manual)')
        if 'X or the NOS button' not in t: bad.append('the upgrade does not name X, the key that fires it')
    else:   # after a test drive, shutting the garage puts you back in your own car, on a run that pays
        pg.click('#dgarage [data-test="rolls_royce_wraith_2017"]')
        pg.wait_for_function("()=>{const s=window.HOC.state;return s&&s.garage&&s.garage.test}", timeout=180000); pg.wait_for_function(READY, timeout=180000); pg.wait_for_timeout(1500)
        pg.evaluate("()=>document.getElementById('ggarage').click()"); pg.wait_for_timeout(600)
        pg.click('#dgarage [data-close]')
        try: pg.wait_for_function("()=>{const s=window.HOC.state;return s&&s.garage&&!s.garage.test&&s.entry.name==='rolls_royce_ghost_2014'}", timeout=60000)
        except Exception: bad.append('a minute after shutting the garage the player is still in the test car, earning nothing: ' + str(pg.evaluate('()=>[window.HOC.state.entry.name, window.HOC.state.garage]')))
    b.close()
print(('FAIL ' + '; '.join(bad)) if bad else 'ok   ' + case); sys.exit(1 if bad else 0)
