# The arcade hall's second review, one case each: py -3 polish/week/checks/arcade_hall2.py cancel|invite|blur|ctrl
import http.server, socketserver, threading, functools, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]; case = sys.argv[1]
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
JS = {
 # picking a game from the list and then taking the walk back (a move key) must not start the machine you happen to stand at
 'cancel': """async () => { const w = (ms) => new Promise(r => setTimeout(r, ms)), A = __arcade, P = await import('/arcade/places.js');
   const ok = P.PLACED.filter(s => !s.cab.broken && !s.cab.door && s.cab.id !== 'bossripper'), b = ok[0], a = ok[ok.length - 1], opened = [];
   A.game.open = (c) => opened.push(c.id);
   A.lobby.place(b.front.x, b.front.z, 3.14); for (let i = 0; i < 40 && A.near !== b.cab.id; i++) await w(100);
   if (A.near !== b.cab.id) return 'setup: not at ' + b.cab.id;
   document.querySelector('#amList [data-cab="' + a.cab.id + '"]').click();
   for (const t of ['keydown', 'keyup']) dispatchEvent(new KeyboardEvent(t, {code: 'KeyS'}));
   await w(900); return opened.length ? 'chose ' + a.cab.id + ', pressed S to stop, and ' + opened + ' started' : '' }""",
 # another player's invite must not shut the game you are in; it waits for you in the hall
 'invite': """async () => { const w = (ms) => new Promise(r => setTimeout(r, ms)), A = __arcade;
   A.game.open({title: 'x', url: './LOBBY.md'}); await w(500);
   A.lobby.onMsg({t: 'invite', from: 7, name: 'Sam'}); await w(500);
   if (!A.game.cab) return 'the invite closed the running game';
   A.game.close(); await w(500);
   return document.querySelector('#lInviteBox').hidden ? 'the invite is gone after the game' : '' }""",
 # a walk key whose keyup went to another window does not keep the hero walking
 'blur': """async () => { const w = (ms) => new Promise(r => setTimeout(r, ms)), L = __arcade.lobby;
   L.place(0, 4, 3.14); dispatchEvent(new KeyboardEvent('keydown', {code: 'KeyA'})); await w(250);
   dispatchEvent(new Event('blur')); await w(150); const x = L.me.x; await w(700);
   return Math.abs(L.me.x - x) > 0.05 ? 'still walking after the window lost focus: ' + (L.me.x - x).toFixed(2) + ' m' : '' }""",
 # Ctrl+F, Ctrl+D, Cmd+S belong to the browser
 'ctrl': """() => { const bad = [];
   for (const [code, k] of [['KeyF', 'ctrlKey'], ['KeyD', 'ctrlKey'], ['KeyS', 'metaKey']]) { const e = new KeyboardEvent('keydown', {code, [k]: true, cancelable: true}); dispatchEvent(e); if (e.defaultPrevented) bad.push(k + '+' + code); dispatchEvent(new KeyboardEvent('keyup', {code})); }
   return bad.length ? 'swallowed: ' + bad.join(', ') : '' }""",
}
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist']); pg = b.new_page(viewport={'width': 1280, 'height': 640})
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/arcade/?offline'); pg.wait_for_selector('#load', state='detached', timeout=90000); pg.wait_for_timeout(2500)
    if pg.is_visible('#pfGo'): pg.click('#pfGo'); pg.wait_for_timeout(1500)
    bad = pg.evaluate(JS[case]); b.close()
print(('FAIL ' + bad) if bad else 'ok   ' + case); sys.exit(1 if bad else 0)
