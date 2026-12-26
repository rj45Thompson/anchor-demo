# After the last fight on Spin Street, with coins, a SHOP pointer shows (inside the picture, 12 px), never blocks, and goes when you are at the door. Both formats.   py -3 brawler/tests/shophint.py <out folder> [local|url]
import io, sys, os, http.server, functools, socket, threading
from playwright.sync_api import sync_playwright
from PIL import Image
OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True); BASE = sys.argv[2] if len(sys.argv) > 2 else 'local'
if BASE == 'local':
    ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
    class Q(http.server.SimpleHTTPRequestHandler):
        extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
        def log_message(self, *a): pass
    with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
    threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start(); BASE = f'http://127.0.0.1:{PORT}/brawler/'
ok = True
def say(c, m):
    global ok; ok = ok and c; print(('ok   ' if c else 'FAIL ') + m, flush=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome')
    for name, (w, h) in (('side', (844, 390)), ('up', (390, 844))):
        ctx = b.new_context(viewport={'width': w, 'height': h}, is_mobile=True, has_touch=True); page = ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
        page.goto(BASE + '?autostart=story&intro=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
        page.evaluate("() => { const g = __suds.g; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); g.money = 20; g.players[0].x = 9; g.players[0].z = 2; }"); page.wait_for_timeout(300)
        for x in (6, 8, 10, 12):   # walk the hero along until a fight starts (the fence), then win it
            page.evaluate("(x) => { __suds.g.players[0].x = x; }", x); page.wait_for_timeout(500)
            if page.evaluate("() => !!__suds.g.lock"): break
        say(page.evaluate("() => !!__suds.g.lock"), f'{name}: a fight fence is up')
        page.evaluate("() => { const g = __suds.g; g.money = 20; }")
        for _ in range(24):   # keep winning every wave until the fence lifts
            page.evaluate("() => { const g = __suds.g; g.money = Math.max(g.money, 20); g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); }"); page.wait_for_timeout(500)
            if not page.evaluate("() => !!__suds.g.lock"): break
        page.wait_for_timeout(500)
        r = page.evaluate("() => { const e = document.querySelector('#shopHint'), r = e.getBoundingClientRect(); return {hidden: e.hidden, l: r.left, t: r.top, r: r.right, b: r.bottom, pe: getComputedStyle(e).pointerEvents}; }")
        say(not r['hidden'] and r['l'] >= 12 and r['r'] <= w - 12 and r['t'] >= 12 and r['b'] <= h - 12, f'{name}: SHOP pointer shows inside the picture {r}'); say(r['pe'] == 'none', f'{name}: it never takes a touch')
        Image.open(io.BytesIO(page.screenshot())).save(os.path.join(OUT, f'hint-{name}.png'))
        page.evaluate("() => { const p = __suds.g.players[0]; p.x = 13.6; p.z = 1.2; }"); page.wait_for_timeout(700)
        say(page.evaluate("() => document.querySelector('#shopHint').hidden"), f'{name}: the pointer is gone when you are at the door')
        say(not errs, f'{name}: no page errors {errs[:2]}'); ctx.close()
    b.close()
sys.exit(0 if ok else 1)
