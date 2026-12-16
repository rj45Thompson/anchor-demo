# The arcade hall's third review, one case each: py -3 polish/week/checks/arcade_hall3.py front|card|pad
import http.server, socketserver, threading, functools, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]; case = sys.argv[1]
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
JS = {
 # holding W from the door walks straight up to the big middle machine: it must offer its game
 'front': """async () => { const w = (ms) => new Promise(r => setTimeout(r, ms)), A = __arcade;
   dispatchEvent(new KeyboardEvent('keydown', {code: 'KeyW'}));
   for (let i = 0, z = 99; i < 80 && Math.abs(A.lobby.me.z - z) > 0.001; i++) { z = A.lobby.me.z; await w(400); }
   dispatchEvent(new KeyboardEvent('keyup', {code: 'KeyW'})); await w(500);
   return A.near === 'bossripper' ? '' : 'stopped against Boss Ripper at z=' + A.lobby.me.z.toFixed(2) + ' and the machine in reach is ' + A.near }""",
 # while the profile card is up, a click on the hall beside it neither walks nor starts a game
 'card': """async () => { const w = (ms) => new Promise(r => setTimeout(r, ms)), A = __arcade;
   A.profile.open(); await w(1500);
   const e = document.elementFromPoint(200, 560), v = document.querySelector('#view');
   v.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, clientX: 200, clientY: 560}));
   const l = document.querySelector('#amList [data-cab]'); const t = A.lobby.target;
   return t ? 'a click beside the profile card set the hero walking to ' + t.x.toFixed(1) + ', ' + t.z.toFixed(1) : '' }""",
 # the A press that says DONE on the profile card is not also a press in the hall
 'pad': """async () => { const w = (ms) => new Promise(r => setTimeout(r, ms)), A = __arcade, P = await import('/arcade/places.js'), opened = [];
   A.game.open = (c) => opened.push(c.id);
   const s = P.PLACED.find(s => s.cab.id === 'quake'); A.lobby.place(s.front.x, s.front.z, 3.14);
   for (let i = 0; i < 40 && A.near !== 'quake'; i++) await w(100);
   if (A.near !== 'quake') return 'setup: not at quake';
   let down = false; const g = () => ({axes: [0, 0], buttons: Array.from({length: 17}, (_, i) => ({pressed: i === 0 && down}))});
   Object.defineProperty(navigator, 'getGamepads', {value: () => [g()], configurable: true});
   A.profile.open(); await w(900); down = true; await w(1500);
   if (A.profile.isOpen()) return 'setup: A did not close the card';
   return opened.length ? 'pressing A for DONE also started ' + opened : '' }""",
}
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']); pg = b.new_page(viewport={'width': 1280, 'height': 640})
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/arcade/?offline'); pg.wait_for_selector('#load', state='detached', timeout=90000); pg.wait_for_timeout(2500)
    if pg.is_visible('#pfGo'): pg.click('#pfGo'); pg.wait_for_timeout(1500)
    bad = pg.evaluate(JS[case]); b.close()
print(('FAIL ' + bad) if bad else 'ok   ' + case); sys.exit(1 if bad else 0)
