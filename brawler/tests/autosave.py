# A reload keeps the run: start a story, win some coins, clear the street, BUY the knuckles, reload; the title has CONTINUE and the knuckles and the coins are still there.
#   py -3 brawler/tests/autosave.py [local|url]   (the buying uses the shop: money is set by the script, the buy is a tap on BUY)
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
def say(c, m):
    global ok; ok = ok and c; print(('ok   ' if c else 'FAIL ') + m, flush=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome'); ctx = b.new_context(viewport={'width': 844, 'height': 390}, is_mobile=True, has_touch=True); page = ctx.new_page(); errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(BASE + '?intro=0'); page.wait_for_timeout(2500)
    say(page.evaluate("() => localStorage.getItem('suds.save.v1')") is None, 'fresh browser: no save')
    page.goto(BASE + '?autostart=story&intro=0'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
    page.evaluate("() => { const g = __suds.g; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); g.spawnT = 1e9; g.money = 36; }"); page.wait_for_timeout(800)
    s1 = page.evaluate("() => JSON.parse(localStorage.getItem('suds.save.v1') || 'null')")
    say(bool(s1) and s1['money'] == 36, f'a street with 36 coins in the purse was saved without any button: {s1 and s1["money"]}')
    # to Mick's by the door, and buy
    page.evaluate("() => { const g = __suds.g, p = g.players[0]; p.x = 13.6; p.z = 1.2; }"); page.wait_for_function("() => !document.querySelector('#prompt').hidden", timeout=8000); page.tap('#prompt'); page.wait_for_function("() => __suds.g.area === 'oddshop'", timeout=8000); page.wait_for_timeout(1500)
    page.evaluate("() => { const p = __suds.g.players[0]; p.x = 2.8; p.z = 1.2; }"); page.wait_for_timeout(900); page.tap('#shopBuy'); page.wait_for_timeout(900)
    s2 = page.evaluate("() => JSON.parse(localStorage.getItem('suds.save.v1') || 'null')")
    say(bool(s2) and 'knuckles' in str(s2['players'][0]) and s2['money'] == 6, f'after the purchase the save has the knuckles and 6 coins: {s2 and s2["money"]}')
    page.goto(BASE + '?intro=0'); page.wait_for_timeout(2500)   # a plain reload, no autostart
    if page.query_selector('#start'): page.click('#start'); page.wait_for_timeout(800)
    try: page.wait_for_selector('#cont', timeout=8000)
    except Exception: pass
    has = page.evaluate("() => !!document.querySelector('#cont')"); say(has, 'after the reload the title has CONTINUE')
    if has:
        page.tap('#cont'); page.wait_for_timeout(600)
        for sel in ('#go', '#start'):
            if page.query_selector(sel): page.click(sel); break
        page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=60000); page.wait_for_timeout(800)
        r = page.evaluate("() => [__suds.g.money, __suds.g.players[0].gear, __suds.g.players[0].stats.punch]"); say(r[0] == 6 and 'knuckles' in str(r[1]), f'after CONTINUE: coins {r[0]}, gear {r[1]}, punch {r[2]}')
    say(not errs, f'no page errors {errs[:2]}'); b.close()
sys.exit(0 if ok else 1)
