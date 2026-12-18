# Fresh start must offer Mags, Dez and Nok to pick, on PC and phone, then reach the street with the pick.
#   py -3 brawler/tests/select.py <screenshot folder>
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
URL = f'http://127.0.0.1:{PORT}/brawler/'
bad = []
def check(ok, what):
    print(('ok   ' if ok else 'FAIL ') + what, flush=True)
    if not ok: bad.append(what)
SHAPES = {'pc': dict(viewport={'width': 1280, 'height': 720}),
          'land': dict(viewport={'width': 915, 'height': 412}, is_mobile=True, has_touch=True)}
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome')
    for name, kw in SHAPES.items():
        for saved in (False, True):
            ctx = b.new_context(**kw); page = ctx.new_page(); errs = []
            page.on('pageerror', lambda e: errs.append(str(e)))
            page.goto(URL); page.wait_for_selector('#start', timeout=30000)
            if saved:   # a returning player: finish a pick, store the run, come back to the title
                page.click('#start'); page.click('#mstory'); page.click('#p1'); page.click('[data-pick="mags"]'); page.wait_for_timeout(500)
                page.evaluate("() => localStorage.setItem('suds.save.v1', JSON.stringify(__suds.core.saveData(__suds.g)))")
                page.goto(URL); page.wait_for_selector('#start', timeout=30000)
            page.click('#start'); page.click('#mstory'); page.click('#p1')
            try: page.wait_for_selector('[data-pick]', timeout=5000)
            except Exception: pass
            picks = page.eval_on_selector_all('[data-pick]', 'els => els.map(e => e.dataset.pick)')
            tag = f'{name}{"-save" if saved else ""}'
            check({'mags', 'dez', 'coach'} <= set(picks), f'{tag}: select offers Mags, Dez, Nok (got {picks})')
            page.screenshot(path=f'{OUT}/select-{tag}.png')
            if picks:
                page.click('[data-pick="coach"]')
                page.wait_for_timeout(800)
                page.screenshot(path=f'{OUT}/after-pick-{tag}.png')
            check(not errs, f'{tag}: no page errors {errs[:1]}')
            ctx.close()
    b.close()
raise SystemExit(1 if bad else 0)
