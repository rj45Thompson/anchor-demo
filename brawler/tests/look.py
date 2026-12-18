# One scene of Suds & Thunder on PC, landscape phone and upright phone, side by side in one picture, for before and after frames.
#   py -3 brawler/tests/look.py <out.png> <1|2 players> "<js run once the game has started; g, C, p, q are game, core, player 1, player 2>" [ms to wait, default 1500]
import http.server, functools, io, os, socket, sys, threading
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT, PLAYERS, JS = sys.argv[1], sys.argv[2], sys.argv[3]
WAIT = int(sys.argv[4]) if len(sys.argv) > 4 else 1500
class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as s:
    s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]
if PORT == 8799: raise SystemExit('got port 8799, run again')
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
shapes = [(dict(viewport={'width': 1280, 'height': 720}), False, (915, 515), (0, 0)),
          (dict(viewport={'width': 915, 'height': 412}, is_mobile=True, has_touch=True), True, (915, 412), (920, 0)),
          (dict(viewport={'width': 412, 'height': 915}, is_mobile=True, has_touch=True), True, (232, 515), (1840, 0))]
sheet = Image.new('RGB', (2072, 515), 'white')
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11'])
    for opts, touch, size, at in shapes:
        c = b.new_context(**opts); pg = c.new_page()
        errors = []
        pg.on('pageerror', lambda e, errors=errors: errors.append(str(e)))
        pg.goto(f'http://127.0.0.1:{PORT}/brawler/')
        pg.wait_for_function('window.__suds && !document.body.classList.contains("booting")', timeout=30000)
        press = pg.tap if touch else pg.click
        press('#start'); press('#mstory'); press('#p2' if PLAYERS == '2' else '#p1'); press('[data-pick=mags]')
        if PLAYERS == '2': press('[data-pick=dez]')
        pg.wait_for_timeout(300); pg.evaluate("() => document.querySelector('#skip')?.click()")
        pg.wait_for_timeout(500)
        pg.evaluate('() => { const g = __suds.g, C = __suds.core, p = g.players[0], q = g.players[1]; ' + JS + ' }')
        pg.wait_for_timeout(WAIT)
        sheet.paste(Image.open(io.BytesIO(pg.screenshot())).resize(size), at)
        if errors: raise SystemExit(f'errors on the page: {errors[:3]}')
        c.close()
    b.close()
srv.shutdown()
sheet.save(OUT)
print('saved', OUT)
