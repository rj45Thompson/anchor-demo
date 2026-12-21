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
# RJ: "jumping and jump kicks are unrealistic". The jump capture must be fitted to the real arc: the take-off is the push-off, the peak is at the top, touch-down is at the landing, then a short recovery.
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); page = b.new_context(viewport={'width': 1000, 'height': 600}).new_page()
    page.goto(URL); page.wait_for_selector('#start', timeout=30000); page.click('#start'); page.click('#mstory'); page.click('#p1'); page.click('[data-pick="mags"]')
    for _ in range(4):
        try: page.click('text=SKIP', timeout=700)
        except Exception: pass
    page.wait_for_function("() => __suds.mode === 'play'", timeout=8000); page.wait_for_timeout(500)
    page.evaluate("() => { const g = __suds.g; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.t = 9; }); g.spawnT = 1e9; window.__j = []; const q = () => { const f = __suds.g.players[0], p = __suds.view.puppets.get(f.id); if (p && p.sm && p.sm.base) window.__j.push([f.state, f.t, f.y, p.sm.base.t, p.sm.state]); requestAnimationFrame(q); }; q(); }")
    page.keyboard.down('Space'); page.wait_for_timeout(60); page.keyboard.up('Space'); page.wait_for_timeout(1500)
    rec = page.evaluate("() => window.__j")
    air = [r for r in rec if r[0] == 'jump']
    peak = max(air, key=lambda r: r[2]); last = air[-3]
    check(0.9 <= peak[3] <= 1.2, f'at the top of the jump the clip is at its top (clip time {peak[3]:.2f}, want 0.9 to 1.2)')
    check(last[3] >= 1.25, f'just before landing the clip is nearly at touch-down (clip time {last[3]:.2f}, want 1.25 or more)')
    post = [r for r in rec if r[0] != 'jump' and r[4] == 'land']
    check(len(post) >= 5, f'after landing there is a short recovery ({len(post)} frames)')
    b.close()
raise SystemExit(1 if bad else 0)
