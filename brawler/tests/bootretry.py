# One failed asset fetch must not end the page: the first request for a model is aborted; the page still loads and plays.   py -3 brawler/tests/bootretry.py
import http.server, functools, os, socket, sys, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as s: s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); ctx = b.new_context(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True); page = ctx.new_page(); seen = {'n': 0}
    def flaky(route):
        seen['n'] += 1
        route.abort() if seen['n'] == 1 else route.continue_()
    page.route('**/models/mags.glb', flaky); page.route('**/anim/clips/fight.json', lambda r: r.continue_())
    page.goto(f'http://127.0.0.1:{PORT}/brawler/?autostart=story&intro=0')
    try: page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=120000); ok = True
    except Exception: ok = False
    print(('ok   ' if ok else 'FAIL ') + f'the first fetch of mags.glb was aborted ({seen["n"]} requests) and the page still loaded and plays'); b.close(); sys.exit(0 if ok else 1)
