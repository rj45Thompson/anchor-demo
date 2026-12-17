# Fifth fresh-eyes pass on the classics, one per argument: card (2048: a thumb still swiping as the win or game-over card fades in does not press its Try again),
# thumb (PAUSE answers while the other thumb holds the stick: Doom, Quake, Doom Mods), away (a game that finishes loading while you are in another app comes up paused).
import http.server, socketserver, threading, functools, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def handle(self):
        try: super().handle()
        except ConnectionError: pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
what = sys.argv[1]; bad = []
def ok(name, good, info=''):
    print(('ok   ' if good else 'FAIL ') + name + (' ' + str(info) if info != '' else ''))
    if not good: bad.append(name)
url = lambda n: f'http://127.0.0.1:{srv.server_address[1]}/games/{n}/'
GAMES = [('doom', '__dos.state()', '__dos.state().frames > 30'), ('quake', '__quake.state()', '__quake.state().running'), ('doommods', '__mods.state()', '__mods.state().running')]
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    def page():
        return b.new_context(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True).new_page()
    if what == 'card':
        pg = page(); pg.goto(url('2048')); pg.wait_for_timeout(1500)
        for kind in ('over', 'won'):
            pg.evaluate("""k => { const g = game2048; g.score = 4321; g.over = k == 'over'; g.won = k == 'won'; g.keepPlaying = false;
                g.actuator.actuate(g.grid, {score: 4321, over: g.over, won: g.won, bestScore: 4321, terminated: true}); }""", kind)
            pg.wait_for_timeout(400)
            tap = """() => { const e = document.querySelector('.retry-button'), t = new Touch({identifier: 3, target: e});
                const ev = new TouchEvent('touchend', {bubbles: true, cancelable: true, changedTouches: [t]}); if (e.dispatchEvent(ev)) e.click();
                const r = e.getBoundingClientRect(), at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
                return game2048.score; }"""
            s = pg.evaluate(tap)
            ok(f'2048 {kind}: a touch ending on Try again while the card is still fading in erases nothing', s == 4321, s)
            pg.wait_for_timeout(2300)
            s = pg.evaluate(tap)
            ok(f'2048 {kind}: Try again works once the card is there', s == 0, s)
    else:
        for n, state, ready in GAMES:
            pg = page(); pg.goto(url(n)); pg.wait_for_timeout(900)
            pg.click('#start')
            if what == 'away':
                pg.evaluate("Object.defineProperty(document, 'hidden', {get: () => true}); document.dispatchEvent(new Event('visibilitychange'))")
            if what == 'away' and n == 'doom': ready = '__dos.state().running'
            pg.wait_for_function(f'window.__{ {"doom":"dos","quake":"quake","doommods":"mods"}[n] } && {ready}', timeout=120000, polling=300)
            pg.wait_for_timeout(2500)
            if what == 'away':
                ok(f'{n}: finished loading while you were in another app, so it waits paused', pg.evaluate(state)['paused'])
            else:
                s = pg.context.new_cdp_session(pg)
                def pt(sel, i):
                    r = pg.locator(sel).bounding_box(); return {'x': r['x'] + r['width'] * .5, 'y': r['y'] + r['height'] * .5, 'id': i}
                a, c = pt('#dpad', 1), pt('#pause', 2)
                touch = lambda t, pts: (s.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': pts}), pg.wait_for_timeout(250))
                touch('touchStart', [a]); touch('touchStart', [a, c]); touch('touchEnd', [c]); pg.wait_for_timeout(400)
                got = pg.evaluate(state)['paused']
                touch('touchEnd', [])
                ok(f'{n}: PAUSE answers while the other thumb holds the stick', got)
            pg.context.close()
    b.close()
sys.exit(1 if bad else 0)
