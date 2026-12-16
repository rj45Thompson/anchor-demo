# The school's third review, one case each: py -3 polish/week/checks/school_review3.py gate|esc
import http.server, socketserver, threading, functools, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]; case = sys.argv[1]
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{srv.server_address[1]}/school/lessons/'; bad = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 1280, 'height': 640})
    if case == 'gate':   # pressing Next while a ball is still falling does not win the next round unplayed
        pg.goto(url + 'gatefly/'); pg.click('#gL'); pg.click('#go')
        pg.wait_for_selector('#next', state='visible', timeout=15000)
        pg.click('#go'); pg.wait_for_timeout(400)
        if pg.is_visible('#next') and pg.is_enabled('#next'): pg.click('#next')
        pg.wait_for_timeout(2500)
        on = pg.evaluate("() => document.querySelectorAll('#dots i.on').length")
        if on != 1: bad.append(f'{on} rounds marked won after playing only the first')
        if not pg.is_visible('#next'): bad.append('Next never came back after the replay')
    else:   # Esc in a lesson closes the machine, like every other machine in the arcade
        for name in ('arena', 'engine', 'fly', 'gatefly', 'headhunt', 'priorgpt', 'snipershot', 'vecscope'):
            pg.goto(url); pg.set_content(f'<iframe src="{url}{name}/" style="width:900px;height:600px"></iframe>')
            pg.evaluate("() => { window.got = []; addEventListener('message', (e) => got.push(e.data && e.data.arcade)) }")
            f = pg.frames[1]; f.wait_for_selector('#toLab', state='attached', timeout=30000); f.wait_for_timeout(300)
            f.evaluate('() => window.focus()'); f.press('body', 'Escape'); pg.wait_for_timeout(300)
            if not pg.evaluate("() => got.includes('close')"): bad.append(f'Esc does nothing in {name}')
    b.close()
print(('FAIL ' + '; '.join(bad)) if bad else 'ok   ' + case); sys.exit(1 if bad else 0)
