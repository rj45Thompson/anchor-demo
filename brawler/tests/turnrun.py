# Film of ?demo=turnrun (Suds alone: run right, turn left while running, repeat; then diagonal). 844x390.
#   py -3 brawler/tests/turnrun.py <out folder> [local|url]
import sys, os, time, glob
sys.argv += [] ; OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True)
BASE = sys.argv[2] if len(sys.argv) > 2 else 'local'
import http.server, functools, socket, threading
from playwright.sync_api import sync_playwright
if BASE == 'local':
    ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
    class Q(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
        def log_message(self, *a): pass
    with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
    threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start(); BASE = f'http://127.0.0.1:{PORT}/brawler/'
errs = []; Q = os.environ.get('Q', ''); UP = os.environ.get('UP')
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); ctx = b.new_context(viewport={'width': 390, 'height': 844} if UP else {'width': 844, 'height': 390}, is_mobile=True, has_touch=True, record_video_dir=OUT, record_video_size={'width': 390, 'height': 844} if UP else {'width': 844, 'height': 390})
    page = ctx.new_page(); page.on('pageerror', lambda e: errs.append(str(e))); page.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    page.goto(BASE + '?demo=turnrun&intro=0' + Q); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000)
    page.wait_for_timeout(26000); print('x,z at end', page.evaluate('() => [__suds.g.players[0].x, __suds.g.players[0].z]')); b.close()
print('errors', errs[:3]); print(glob.glob(os.path.join(OUT, '*.webm')))
