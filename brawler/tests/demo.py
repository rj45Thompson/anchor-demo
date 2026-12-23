# ?demo=jump / ?demo=kick: does the live demo hook make Suds jump (and jump-kick)? Counts the frames in the air and the kicks in 6 s.
import http.server, functools, os, socket, sys, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as s: s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); ctx = b.new_context(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True)
    for demo in ('jump', 'kick'):
        page = ctx.new_page(); page.goto(f'http://127.0.0.1:{PORT}/brawler/?autostart=story&demo={demo}'); page.wait_for_timeout(1500)
        for _ in range(3):
            try: page.tap('text=SKIP', timeout=800)
            except Exception: pass
        page.wait_for_function("() => __suds.mode === 'play'", timeout=15000)
        page.evaluate("() => { window.__s = {air: 0, kicks: 0, peak: 0}; let prev = false; setInterval(() => { const p = __suds.g.players[0]; if (p.y > 0.05) window.__s.air++; window.__s.peak = Math.max(window.__s.peak, p.y); const k = p.state === 'attack' && p.move === 'jumpkick'; if (k && !prev) window.__s.kicks++; prev = k; }, 16); }")
        page.wait_for_timeout(6500); r = page.evaluate("() => window.__s")
        print(('ok  ' if r['air'] > 20 and (demo == 'jump' or r['kicks'] >= 1) else 'FAIL'), demo, r); page.close()
    b.close()
