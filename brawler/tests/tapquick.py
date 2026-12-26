# Does a very short tap (15 ms) on each of the six buttons always start the move? Real CDP touch, from the button's centre, 6 times each, with a pause of 1.4 s.   py -3 brawler/tests/tapquick.py [local|url]
import sys, os, http.server, functools, socket, threading, time
from playwright.sync_api import sync_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'local'
if BASE == 'local':
    ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
    class Q(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
        def log_message(self, *a): pass
    with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
    threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start(); BASE = f'http://127.0.0.1:{PORT}/brawler/'
ok = True
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); ctx = b.new_context(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True); page = ctx.new_page(); cdp = ctx.new_cdp_session(page)
    page.goto(BASE + '?autostart=story&intro=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    page.evaluate("() => { const g = __suds.g; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.players[0].hp = 1e5; window.__sw = 0; const p = __suds.g.players[0]; let was = ''; const t = () => { if (p.state === 'attack' && was !== 'attack') window.__sw++; was = p.state; requestAnimationFrame(t); }; requestAnimationFrame(t); }")
    for tag, mv in (('LP', 'jab'), ('MP', 'hook'), ('HP', 'upper'), ('LK', 'front'), ('MK', 'kick'), ('HK', 'heavykick')):
        r = page.locator(f'#pads [data-tag={tag}]').bounding_box(); x, y = r['x'] + r['width'] / 2, r['y'] + r['height'] / 2; n0 = page.evaluate("() => window.__sw"); moves = []
        for _ in range(6):
            cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y, 'id': 5}]}); page.wait_for_timeout(15); cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); page.wait_for_timeout(1400)
        n = page.evaluate("() => window.__sw") - n0; good = n == 6; ok = ok and good; print(('ok   ' if good else 'FAIL ') + f'{tag} ({mv}): {n} of 6 quick taps of 15 ms started a move', flush=True)
    print('press hook:', page.evaluate("() => [__suds.press('LP'), __suds.press('nope')]")); b.close()
sys.exit(0 if ok else 1)
