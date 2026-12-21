# CHUTE-AWARD BUG: once a fake token is spent the skill path is the only way to win; a prize that tumbles into the chute without a won grab must not pay.
# A player with no token keeps the old free grab (anything in the chute after a drop pays).   py -3 arcade/tests/claw-chute.py
import functools, http.server, pathlib, socketserver, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, r, c): pass
srv = S(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{srv.server_address[1]}/arcade/play3d/claw/index.html'
bad = []
def ok(c, m):
    print(('ok   ' if c else 'FAIL ') + m, flush=True)
    if not c: bad.append(m)
def load(br, tokens):
    c = br.new_context(viewport={'width': 900, 'height': 600}); c.add_init_script(f"localStorage.setItem('anchor-arcade-tokens-v1','{tokens}');localStorage.setItem('anchor-claw-free-v1','1')")   # a returning visitor
    pg = c.new_page(); pg.goto(URL); pg.wait_for_function('window.__claw && window.__claw.api', timeout=60000); pg.wait_for_timeout(800); return c, pg
with sync_playwright() as p:
    br = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'])
    # 1. a token is spent on a grab of the bear; during the skill phases a different prize falls into the chute
    c, pg = load(br, 9)
    pg.evaluate("(()=>{const a=__claw.api,q=a.prizes.find(p=>p.p.id==='bear');a.set(q.b.position.x,q.b.position.z);a.drop()})()")
    pg.wait_for_function("__claw.state==='mash'", timeout=20000)
    other = pg.evaluate("(()=>{const a=__claw.api,q=a.prizes.find(p=>p.p.id!=='bear');q.b.position.set(-0.2,__claw.FLOOR-0.2,0.2);q.b.velocity.setZero();return q.p.id})()")
    pg.wait_for_timeout(500)
    ok(pg.evaluate("__claw.won") == 0, f'token spent, {other} tumbles into the chute mid-grab: no award (won={pg.evaluate("__claw.won")})')
    # 2. the grab is lost, the round ends back at aim with tokens in hand; a prize tumbling in then must not pay either
    pg.evaluate("(()=>{const k=__claw.api.sk;k.level=0;for(let i=0;i<4000&&!k.result;i++)k.tick(1/60)})()")
    pg.wait_for_function("__claw.state==='aim'", timeout=30000)
    pg.evaluate("(()=>{const a=__claw.api,q=a.prizes[0];q.b.position.set(-0.2,__claw.FLOOR-0.2,0.2);q.b.velocity.setZero()})()"); pg.wait_for_timeout(500)
    ok(pg.evaluate("__claw.won") == 0, 'back at aim with tokens left, a tumbled prize does not pay')
    # 3. the skill path still pays: a perfect grab of the bear carries it to the chute and wins
    pg.evaluate("(()=>{const a=__claw.api,q=a.prizes.find(p=>p.p.id==='bear');a.set(q.b.position.x,q.b.position.z);a.drop()})()")
    pg.wait_for_function("__claw.state==='mash'", timeout=20000)
    pg.evaluate("(()=>{const k=__claw.api.sk;k.level=k.target;k.press()})()"); pg.wait_for_function("__claw.state==='wheel'", timeout=5000)
    pg.evaluate("(()=>{const k=__claw.api.sk;for(let i=0;i<600&&!k.armed;i++)k.tick(1/60);k.needle=k.zone.center;k.press()})()")
    pg.wait_for_function("__claw.won>=1", timeout=40000)
    ok(pg.evaluate("__claw.won") == 1, 'a won skill grab still pays exactly once')
    c.close()
    # 4. no token: the free grab keeps the old rule (a prize in the chute after a drop pays)
    c, pg = load(br, 0)
    pg.evaluate("(()=>{const a=__claw.api;a.set(0.1,-0.1);a.drop()})()"); pg.wait_for_timeout(300)
    pg.evaluate("(()=>{const a=__claw.api,q=a.prizes[0];q.b.position.set(-0.2,__claw.FLOOR-0.2,0.2);q.b.velocity.setZero()})()"); pg.wait_for_timeout(500)
    ok(pg.evaluate("__claw.won") == 1, 'no token: the free grab still pays a prize that reaches the chute')
    c.close()
    # 5. a first visit (empty storage) is given 3 free tokens once; the second visit is not
    c = br.new_context(viewport={'width': 900, 'height': 600}); pg = c.new_page(); pg.goto(URL); pg.wait_for_function('window.__claw && window.__claw.api', timeout=60000); pg.wait_for_timeout(500)
    ok(pg.evaluate("+localStorage.getItem('anchor-arcade-tokens-v1')") == 3 and pg.evaluate("__claw.firstVisit"), 'first visit: 3 free tokens')
    pg.evaluate("localStorage.setItem('anchor-arcade-tokens-v1','0')"); pg.reload(); pg.wait_for_function('window.__claw && window.__claw.api', timeout=60000); pg.wait_for_timeout(500)
    ok(pg.evaluate("+localStorage.getItem('anchor-arcade-tokens-v1')") == 0 and not pg.evaluate("__claw.firstVisit"), 'returning player at 0: no second gift, free grab kept')
    c.close(); br.close()
print('claw-chute ok' if not bad else f'{len(bad)} failed'); sys.exit(1 if bad else 0)
