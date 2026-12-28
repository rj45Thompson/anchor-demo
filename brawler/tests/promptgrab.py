# B33: tapping the "GRAB PICKS UP THE PIPE" plate must pick the pipe up (it looks like a button).   py -3 brawler/tests/promptgrab.py [local|url]   (fails on a build without the fix)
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
ok = True
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); ctx = b.new_context(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True); page = ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(BASE + '?autostart=story&intro=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    page.evaluate("() => { const g = __suds.g; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; const p = g.players[0]; p.x = 10.6; p.z = 1.6; }"); page.wait_for_timeout(800)
    txt = page.evaluate("() => { const e = document.querySelector('#prompt'); return e.hidden ? null : e.textContent; }"); print('prompt:', txt)
    page.tap('#prompt'); page.wait_for_timeout(600)
    h = page.evaluate("() => __suds.g.players[0].hold && __suds.g.players[0].hold.kind"); good = h == 'pipe' and not errs; ok = ok and good
    print(('ok   ' if good else 'FAIL ') + f'tapping the plate "{txt}": the hero holds {h}; errors {errs[:1]}'); b.close()
sys.exit(0 if ok else 1)
