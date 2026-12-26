# The shop is open by default: no ?shop param, Spin Street has Mick's door; ?shop=0 shuts it.   py -3 brawler/tests/shopopen.py [local|url]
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
    b = pw.chromium.launch(channel='chrome')
    for q, want in (('', True), ('&shop=0', False)):
        page = b.new_page(viewport={'width': 844, 'height': 390}); page.goto(BASE + '?autostart=story&intro=0' + q); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(800)
        has = page.evaluate("() => __suds.core.doorList(__suds.core.AREAS.spin).some(d => d[0] === 'oddshop')"); good = has == want; ok = ok and good; print(('ok   ' if good else 'FAIL ') + f'url "{q}": Mick\'s door on Spin Street = {has} (want {want})', flush=True); page.close()
    b.close()
sys.exit(0 if ok else 1)
