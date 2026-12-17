# Words sweep 4, Suds & Thunder: player 2's keys are named in words, the host's code card names the button to press, and a knock-out says what it really costs. py -3 polish/week/checks/words_suds.py <keys|code|broke>
import http.server, socketserver, threading, functools, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, *a): pass
srv = S(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
what = sys.argv[1]; bad = 0
def ok(good, msg):
    global bad; bad += not good; print(('ok   ' if good else 'FAIL ') + msg)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11'])
    pg = b.new_page(viewport={'width': 1280, 'height': 640}, service_workers='block')
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/brawler/?code=ABCD')
    pg.locator('#how').wait_for(timeout=60000)
    text = lambda: ' '.join(pg.inner_text('#panel').split())
    if what == 'keys':
        pg.click('#how'); keys = pg.locator('#panel .keys b').all_inner_texts()
        for name in ('Comma', 'Period', 'Slash', 'Semicolon', 'Apostrophe'):
            ok(any(k.startswith(name + ' or Num') for k in keys), name)
    elif what == 'code':
        btn = pg.get_by_role('button', name='2 players, online')
        name = ' '.join(btn.inner_text().split()); btn.click(); pg.click('#host')
        pg.get_by_text('Read it to your friend').wait_for(timeout=15000)
        t = text(); ok(f'press {name}' in t, t)
    else:
        for money, want in ((0, None), (90, '$30')):
            pg.evaluate('localStorage.clear()'); pg.reload(); pg.locator('#how').wait_for(timeout=60000)
            pg.click('#one'); pg.wait_for_timeout(300)
            if not pg.locator('[data-pick]').count(): pg.click('#one')
            pg.locator('[data-pick]').first.click(); pg.wait_for_timeout(2500)
            pg.evaluate('m => { const g = __suds.g; g.money = m; for (const f of g.players) { f.hp = 0; f.state = "ko"; f.t = 3; } }', money)
            for _ in range(30):
                if pg.locator('#again').count(): break
                pg.keyboard.press('Enter') if pg.evaluate('__suds.mode') not in ('play', 'over') else None
                pg.evaluate('for (const f of __suds.g.players) { f.hp = 0; f.state = "ko"; f.t = 3; }'); pg.wait_for_timeout(500)
            t = text() if pg.locator('#again').count() else f'(no card, mode {pg.evaluate("__suds.mode")})'
            ok('You went down' in t and ('cash' not in t.lower() if want is None else want in t), f'${money}: {t}')
sys.exit(bool(bad))
