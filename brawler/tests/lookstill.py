# the figures' light, before/after: Suds, a butcher and a hooded dock rat in Spin Street, normal play (?look=old = the milky one). py -3 brawler/tests/lookstill.py <out folder>  (UP=1 upright)
import io, sys, os, http.server, functools, socket, threading
from playwright.sync_api import sync_playwright
from PIL import Image
OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True); UP = os.environ.get('UP')
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as so: so.bind(('127.0.0.1', 0)); PORT = so.getsockname()[1]
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Q, directory=ROOT)).serve_forever, daemon=True).start()
VW, VH = (390, 844) if UP else (844, 390)
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome')
    for tag, q in (('before', '&look=old'), ('after', ''), ('zone-on', ''), ('zone-active', '')):
        ctx = b.new_context(viewport={'width': VW, 'height': VH}, is_mobile=True, has_touch=True); page = ctx.new_page()
        page.goto(f'http://127.0.0.1:{PORT}/brawler/?autostart=story&intro=0&zone=1{q}'); page.wait_for_function("() => typeof __suds !== 'undefined' && __suds.mode === 'play'", timeout=180000); page.wait_for_timeout(1500)
        page.evaluate("""() => { const g = __suds.g, p = g.players[0]; g.fighters.filter(f => f.team === 1).forEach(f => { f.state = 'ko'; f.hp = 0; }); p.x = 14; p.z = 2; p.face = 1; p.hp = 9999; const a = __suds.core.spawnForTest(g, 'baker', p.x + 1.6, p.z), c = __suds.core.spawnForTest(g, 'pigeon', p.x + 3.4, p.z + 0.1); for (const f of [a, c]) { f.hp = f.max = 9999; f.frozen = true; } g.spawnT = 1e9; }""")
        if tag == 'zone-active':
            page.evaluate("() => { __suds.g.players[0].meter = 1; __suds.g.players[0].inv = 5; }"); page.keyboard.down('KeyO'); page.keyboard.down('KeyL'); page.wait_for_timeout(260); page.keyboard.up('KeyO'); page.keyboard.up('KeyL'); page.wait_for_timeout(900)
        page.wait_for_timeout(1500); Image.open(io.BytesIO(page.screenshot())).save(os.path.join(OUT, f'{tag}.png')); ctx.close()
    b.close()
print('ok')
