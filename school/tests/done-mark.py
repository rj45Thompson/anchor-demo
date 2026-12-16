# A lesson finished is a lesson the lab remembers: before it the machine says nothing, after the three answers its prompt says FINISHED.
#   py -3 school/tests/done-mark.py
import functools, http.server, pathlib, socketserver, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, *a): pass
srv = S(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_address[1]}/'
bad = []
def ok(c, m):
    print(('ok   ' if c else 'FAIL ') + m, flush=True)
    if not c: bad.append(m)
with sync_playwright() as p:
    br = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--use-angle=d3d11', '--ignore-gpu-blocklist'])
    pg = br.new_page(viewport={'width': 1280, 'height': 720})
    def prompt():
        pg.goto(BASE + 'school/?offline')
        pg.wait_for_function('window.__arcade&&__arcade.timing.ms!==null', timeout=90000)
        pg.evaluate("(()=>{const p=document.querySelector('#profile');if(p&&!p.hidden)document.querySelector('#pfGo').click();document.querySelector('#schoolIntro').hidden=true})()")
        s = pg.evaluate("import('../arcade/places.js').then(m=>m.PLACED.find(s=>s.cab.id==='engine').front)")
        pg.wait_for_function('__arcade.hall.ready', timeout=30000)
        pg.evaluate(f"__arcade.lobby.place({s['x']},{s['z']},Math.PI)")
        pg.wait_for_function("__arcade.near==='engine'", timeout=8000); pg.wait_for_timeout(400)
        return pg.inner_text('#hubAct')
    ok('FINISHED' not in prompt(), 'a lesson not yet done says nothing at its machine')
    pg.evaluate("document.querySelector('#schoolIntro').hidden=false"); pg.locator('#siStart').click(); pg.wait_for_url('**/school/lessons/priorgpt/', timeout=15000)
    ok(True, 'the welcome card starts lesson 1 in one press')
    pg.goto(BASE + 'school/lessons/engine/')
    for n, need in enumerate(([0, 3], [1, 4], [2, 3])):
        for i in need: pg.locator('#facts button').nth(i).click()
        if n < 2: pg.locator('#next').click()
    pg.wait_for_timeout(300)
    on = pg.inner_text('#onward') if pg.locator('#onward').count() else ''
    ok('1 of 8 lessons done' in on and 'Next lesson: Teach the robot' in on, f'a finished lesson offers the next one and says how far along you are: {on!r}')
    pg.locator('#onward a').click()
    ok('/school/lessons/arena/' in pg.url, f'the press opens it: {pg.url}')
    ok('FINISHED' in prompt(), 'after the three answers the machine says FINISHED')
    br.close()
sys.exit(1 if bad else 0)
