# Online host with every relay down must say so within ~8 s and offer Retry (grader row G-suds-1).
#   py -3 brawler/tests/relaydown.py <screenshot folder>
import http.server, functools, os, socket, sys, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as s: s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', args=['--host-resolver-rules=MAP relay.damus.io ~NOTFOUND, MAP nos.lol ~NOTFOUND, MAP relay.primal.net ~NOTFOUND'])
    ctx = b.new_context(viewport={'width': 844, 'height': 390})
    page = ctx.new_page(); page.goto(f'http://127.0.0.1:{PORT}/brawler/'); page.wait_for_selector('#start', timeout=30000); page.click('#start')
    print('loaded', flush=True); page.click('#online'); print('online', flush=True); page.click('#host', timeout=5000); print('hosted', flush=True); page.wait_for_timeout(1500); print(page.inner_text('#panel')[:200], flush=True)
    page.wait_for_selector('#retry', timeout=12000); page.screenshot(path=f'{OUT}/relay_down.png')
    print('ok   retry offered:', page.inner_text('#panel .msg')[:80])
    page.click('#retry'); page.wait_for_timeout(1000); print('ok   retry reopens the room panel:', 'your code' in page.inner_text('#panel').lower())
    b.close()
