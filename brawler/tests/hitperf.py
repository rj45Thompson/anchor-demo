# 8 foes fighting for 3 minutes on d3d11: frame time and JS heap at the start and end.  py -3 brawler/tests/hitperf.py [brawler root] [seconds]
import sys, os, http.server, functools, socket, threading, time
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); SEC = int(sys.argv[2]) if len(sys.argv) > 2 else 180
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start()
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu', '--enable-precise-memory-info', '--js-flags=--expose-gc']); page = b.new_context(viewport={'width': 844, 'height': 390}).new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(f'http://127.0.0.1:{PORT}/brawler/?autostart=story&intro=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    page.evaluate("""() => { const g = __suds.g, C = __suds.core, p = g.players[0]; p.hp = 1e9; g.spawnT = 1e9; window.__keep = () => { const foes = g.fighters.filter(f => f.team === 1 && f.state !== 'ko'); for (let i = foes.length; i < 8; i++) { const f = C.spawnForTest(g, ['pigeon','baker','karate','presser'][i % 4], p.x + 3 + i, 1 + (i % 4)); f.hp = f.max = 1e9; } p.hp = 1e9; }; window.__fr = []; let l = performance.now(); (function k() { const n = performance.now(); __fr.push(n - l); l = n; if (__fr.length > 4000) __fr.shift(); requestAnimationFrame(k); })(); setInterval(__keep, 500); }""")
    heap = lambda: page.evaluate("() => { gc(); return performance.memory.usedJSHeapSize / 1e6; }")
    page.keyboard.down('d'); h0 = heap(); t0 = time.time()
    while time.time() - t0 < SEC:
        for k in ['j', 'k', 'j', 'j']: page.keyboard.press(k); page.wait_for_timeout(260)
        page.evaluate("() => { const p = __suds.g.players[0]; if (p.x > __suds.g.area_len - 5) p.x = 20; }")
    fr = page.evaluate("() => __fr.slice(-1500)"); fr.sort(); h1 = heap(); b.close()
print(f'median frame {fr[len(fr)//2]:.1f} ms, p95 {fr[int(len(fr)*.95)]:.1f} ms, heap {h0:.1f} -> {h1:.1f} MB, page errors {errs[:3]}')
