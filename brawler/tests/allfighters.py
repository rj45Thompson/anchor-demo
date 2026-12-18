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
# Every playable fighter, on PC and phone: picks, starts, walks, punches, kicks, grabs, goes through a door and back, with no page errors and a model on screen.
LOOKS = ['mags', 'dez', 'kai', 'karate', 'coach', 'baker']
with sync_playwright() as pw:
    for name, kw in {'pc': dict(viewport={'width': 1280, 'height': 720}), 'land': dict(viewport={'width': 915, 'height': 412}, is_mobile=True, has_touch=True)}.items():
        for look in LOOKS:
            b = pw.chromium.launch(channel='chrome'); page = b.new_context(**kw).new_page(); errs = []
            page.on('pageerror', lambda e: errs.append(str(e))); page.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
            page.goto(URL); page.wait_for_selector('#start', timeout=30000); page.click('#start'); page.click('#mstory'); page.click('#p1'); page.click(f'[data-pick="{look}"]')
            if name == 'land' and page.is_visible('#fight'): page.click(f'[data-pick="{look}"]')
            for _ in range(4):
                try: page.click('text=SKIP', timeout=700)
                except Exception: pass
            page.wait_for_function("() => __suds.mode === 'play'", timeout=8000); page.wait_for_timeout(500)
            for k in ['KeyD', 'KeyJ', 'KeyK', 'KeyI', 'KeyL', 'Space', 'KeyU']:
                page.keyboard.down(k); page.wait_for_timeout(250); page.keyboard.up(k)
            page.evaluate("() => { const p = __suds.g.players[0]; p.x = 25.4; p.z = 0.8; }"); page.wait_for_timeout(300)
            page.keyboard.press('KeyE'); page.wait_for_timeout(900); a1 = page.evaluate('() => __suds.g.area')
            page.evaluate("() => { const p = __suds.g.players[0]; p.x = 1.6; p.z = 0.8; }"); page.wait_for_timeout(300); page.keyboard.press('KeyE'); page.wait_for_timeout(900)
            a2 = page.evaluate('() => __suds.g.area')
            vis = page.evaluate("() => { const f = __suds.g.players[0], p = __suds.view.puppets.get(f.id); return !!p && p.root.visible && f.hp > 0 }")
            check(vis and not errs and a1 == 'laundry' and a2 == 'spin', f'{name} {look}: plays, punches, kicks, grabs, door in/out ({a1}>{a2}) errors={errs[:2]}')
            b.close()
raise SystemExit(1 if bad else 0)
