# The heavy punch + heavy kick chord (O + L) with the second key arriving 0..200 ms after the first: does the Zone (meter full, a foe within 3.2 m) start every time?   py -3 brawler/tests/chordgap.py [local|url]
import sys, os, http.server, functools, socket, threading
from playwright.sync_api import sync_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'local'
if BASE == 'local':
    ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
    class Q(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
        def log_message(self, *a): pass
    with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
    threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start(); BASE = f'http://127.0.0.1:{PORT}/brawler/'
SETUP = "() => { const g = __suds.g, C = __suds.core, p = g.players[0]; g.zone = null; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.spawned = 99; p.x = 20; p.z = 2.2; p.face = 1; p.hp = 5000; p.meter = 1; p.inv = 5; p.state = 'idle'; const f = C.spawnForTest(g, 'baker', 21.0, 2.2); f.hp = f.max = 500; f.frozen = true; }"
bad = 0
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); page = b.new_page(viewport={'width': 844, 'height': 390}); page.goto(BASE + '?autostart=story&intro=0&zone=1')
    page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    for first, second in (('KeyO', 'KeyL'), ('KeyL', 'KeyO')):
        for gap in (0, 20, 40, 80, 120, 160, 250):
            page.evaluate(SETUP); page.wait_for_timeout(500)
            page.keyboard.down(first); page.wait_for_timeout(gap) if gap else None; page.keyboard.down(second); page.wait_for_timeout(260); page.keyboard.up(first); page.keyboard.up(second); page.wait_for_timeout(700)
            r = page.evaluate("() => { const g = __suds.g, p = g.players[0]; return [!!g.zone, p.hp < 5000, p.state, p.move] }")
            ok = r[0]; bad += (not ok and gap <= 120)
            print(('ok  ' if ok else ('..  ' if gap > 120 else 'FAIL')), f'{first[3]} then {second[3]} after {gap} ms: zone {r[0]}, health spent {r[1]}, {r[2]} {r[3]}')
            page.wait_for_timeout(300); page.evaluate("() => { __suds.g.zone = null; }")
    b.close()
print('FAIL: the chord did not start the Zone within 120 ms' if bad else 'ok   a chord whose keys land up to 120 ms apart starts the Zone'); sys.exit(1 if bad else 0)
