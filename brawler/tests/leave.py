# Leaving a run on a phone: BACK and Quit to title ask first, and Continue is there afterwards.
#   py -3 brawler/tests/leave.py
import http.server, functools, os, threading
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
assert srv.server_port != 8799
threading.Thread(target=srv.serve_forever, daemon=True).start()
bad = []
def check(ok, what):
    print('ok  ' if ok else 'FAIL', what)
    if not ok: bad.append(what)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--ignore-gpu-blocklist', '--use-angle=d3d11'])
    pg = b.new_context(viewport={'width': 915, 'height': 412}, has_touch=True, is_mobile=True).new_page()
    url = f'http://127.0.0.1:{srv.server_port}/brawler/'
    def ready(): pg.wait_for_function('window.__suds && !document.body.classList.contains("booting")', timeout=40000)
    def tap_back():   # on a phone the arcade's BACK tucks itself into a tab after a few seconds; a tap on the tab brings it out
        if not pg.is_visible('#fsBack'):
            pg.tap('#fsTab'); pg.wait_for_timeout(300)
        pg.tap('#fsBack')
    pg.goto(url); ready()
    pg.tap('#start'); pg.tap('#mstory'); check(not pg.query_selector('#p2'), 'a phone on its own is not offered 2 players here'); pg.tap('#back')
    pg.tap('#versus'); pg.wait_for_timeout(300)
    check(not pg.query_selector('#here') and pg.is_visible('#host'), 'versus on a phone offers online only')
    pg.tap('#back'); pg.wait_for_timeout(300)
    pg.tap('#mstory'); pg.tap('#p1'); pg.tap('[data-pick=mags]'); pg.wait_for_timeout(500); pg.evaluate("() => document.querySelector('#skip')?.click()"); pg.wait_for_timeout(500)
    pg.tap('#pauseBtn'); pg.wait_for_timeout(300)
    check(not pg.query_selector('#join'), 'nor Player 2 joins in the pause menu')
    pg.tap('#back'); pg.wait_for_timeout(300)
    pg.evaluate('__suds.g.money = 123')
    tap_back(); pg.wait_for_timeout(500)
    check(pg.url == url, 'BACK during a fight does not leave at once')
    check(pg.is_visible('#leave'), 'it asks first')
    pg.tap('#back'); pg.wait_for_timeout(400)
    check(pg.evaluate('__suds.mode') == 'play' if pg.evaluate('typeof __suds.mode') == 'string' else not pg.is_visible('#leave'), 'Keep playing goes back to the fight')
    check(pg.evaluate('__suds.g.money') == 123, 'and it is the same run')
    pg.tap('#pauseBtn'); pg.wait_for_timeout(400)
    pg.tap('#quit'); pg.wait_for_timeout(400)
    check(pg.is_visible('#leave'), 'Quit to title asks first')
    pg.tap('#leave'); pg.wait_for_timeout(600)
    check(pg.is_visible('#cont'), 'after quitting, Continue is on the title')
    pg.tap('#cont'); pg.tap('#p1'); pg.wait_for_timeout(700)
    check(pg.evaluate('__suds.g.money') == 123, 'Continue has the cash you left with')
    pg.evaluate('__suds.g.money = 456')
    tap_back(); pg.wait_for_timeout(400)
    with pg.expect_navigation(timeout=15000):
        pg.tap('#leave')
    pg.goto(url); ready()
    if pg.is_visible('#start'): pg.tap('#start')
    check(pg.is_visible('#cont'), 'after leaving with BACK, Continue is on the title')
    pg.tap('#cont'); pg.tap('#p1'); pg.wait_for_timeout(700)
    check(pg.evaluate('__suds.g.money') == 456, 'and it has the cash from then')
    pg.evaluate("navigator.getGamepads = () => [{buttons: [], axes: [0, 0]}]; __suds.g.players[0].look = 'dez'")
    pg.tap('#pauseBtn'); pg.wait_for_timeout(300); pg.tap('#join'); pg.wait_for_timeout(700)
    check(pg.evaluate('__suds.g.players[1].look') == 'mags', 'a friend joining Dez is not a second Dez')
    check('Mags' in pg.inner_text('#bars') or 'MAGS' in pg.inner_text('#bars'), 'and the health bar has their name')
    danger = "document.body.classList.contains('danger')"
    pg.evaluate("for (const q of __suds.g.players) q.inv = 999; __suds.g.players[0].hp = 10"); pg.wait_for_timeout(500)
    check(pg.evaluate(danger), 'nearly out of health, the edges of the screen go red')
    pg.screenshot(path=os.environ.get('SHOT', os.path.join(ROOT, 'brawler', 'tests', '.danger.png'))) if os.environ.get('SHOT') else None
    pg.evaluate("__suds.g.players[0].hp = 100"); pg.wait_for_timeout(500)
    check(not pg.evaluate(danger), 'and stop when you have eaten')
    b.close()
srv.shutdown()
raise SystemExit(1 if bad else 0)
