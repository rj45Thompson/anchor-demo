# Fourth fresh-eyes pass on the classics, one per argument: save (on a phone, MENU / OK alone save a game of Doom: an empty slot wants a name),
# mods (Doom Mods says so when its engine file will not download; it said STARTING for ever), dos (the same for the DOS games; they said LOADING for ever).
import http.server, socketserver, threading, functools, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
what = sys.argv[1]; bad = []
def ok(name, good, info=''):
    print(('ok   ' if good else 'FAIL ') + name + (' ' + str(info) if info != '' else ''))
    if not good: bad.append(name)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    cx = b.new_context(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True)
    pg = cx.new_page()
    url = lambda n: f'http://127.0.0.1:{srv.server_address[1]}/games/{n}/'
    if what == 'save':
        pg.goto(url('doom')); pg.wait_for_timeout(800)
        pg.click('#start')
        pg.wait_for_function('window.__dos && __dos.state().frames > 60', timeout=90000); pg.wait_for_timeout(4000)
        def tap(name):
            pg.evaluate("""n => { const b = document.querySelector(`[data-name="${n}"]`);
                b.setPointerCapture = () => {};
                b.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, cancelable: true, pointerId: 7}));
                setTimeout(() => b.dispatchEvent(new PointerEvent('pointerup', {bubbles: true, pointerId: 7})), 150); }""", name)
            pg.wait_for_timeout(1300)
        def down():
            pg.keyboard.down('ArrowDown'); pg.wait_for_timeout(70); pg.keyboard.up('ArrowDown'); pg.wait_for_timeout(700)
        for n in ('MENU', 'OK', 'OK', 'OK'): tap(n)   # New Game, first episode, the offered skill
        pg.wait_for_timeout(5000)
        tap('MENU')
        for _ in range(3): down()
        for n in ('OK', 'OK', 'OK'): tap(n)   # Save Game, the first slot, done
        pg.wait_for_timeout(2500)
        files = pg.evaluate('__dos.files()')
        ok('Doom: MENU, Save Game, OK, OK saves the game', any(f.upper() == 'DOOMSAV0.DSG' for f in files), [f for f in files if 'SAV' in f.upper()])
    else:
        n, pat = ('doommods', '**/engine/index.wasm') if what == 'mods' else ('doom', '**/wdosbox.wasm')
        cx.route(pat, lambda r: r.abort())
        pg.goto(url(n)); pg.wait_for_timeout(800)
        pg.click('#start')
        try: pg.wait_for_selector('#again', timeout=30000)
        except Exception: pass
        txt = pg.evaluate("document.querySelector('#status').textContent")
        ok(f'{n}: a game file that will not download is said, with TRY AGAIN', 'did not load' in txt and pg.is_visible('#again'), txt)
    b.close()
sys.exit(1 if bad else 0)
