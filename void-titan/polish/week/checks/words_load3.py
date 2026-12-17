# Words sweep 3: Juke Box, the options bot's chat and the school's two downloading lessons say a failed download in plain words, with a Try again that reloads. py -3 polish/week/checks/words_load3.py <juke|school|bot>
import http.server, socketserver, threading, functools, pathlib, sys, os
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, *a): pass
srv = S(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
what = sys.argv[1]; SHOTS = os.environ.get('SHOTS'); bad = 0
cases = {'juke': [('jukebox/?wizard=off', '**/songs/music/*.{ogg,mp3,m4a,opus}', '#songfail')], 'bot': [('options-bot/', '**/*.workers.dev/**', '#talk')],
    'school': [('school/lessons/headhunt/', '**/headhunt/data.json', '#ask'), ('school/lessons/priorgpt/', '**/priors.txt', '#phrase')]}[what]
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11'])
    for path, block, box, w, h in [(*c, *v) for c in cases for v in ((844, 390), (1280, 640))]:
        pg = b.new_page(viewport={'width': w, 'height': h}, has_touch=w < 900, is_mobile=w < 900, service_workers='block')
        pg.route(block, lambda r: r.abort())
        pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/{path}'); pg.wait_for_timeout(9000)
        t = pg.inner_text(box) if pg.locator(box).count() else '(no box)'
        btn = pg.locator(box).get_by_role('button', name='Try again') if pg.locator(box).count() else None
        if what == 'bot':
            good = 'connection' in t and 'fetch' not in t.lower(); print(('ok   ' if good else 'FAIL ') + f'{w}x{h}', ' '.join(t.split())[:400]); bad += not good; pg.close(); continue
        good = 'connection' in t and 'fetch' not in t.lower() and btn is not None and btn.count() == 1 and btn.is_visible() and btn.is_enabled()
        if SHOTS: pg.screenshot(path=f'{SHOTS}/{what}-{box[1:]}-load-{w}.png')
        if good:
            pg.unroute(block); pg.evaluate('window.__old = 1')
            btn.click(); pg.wait_for_timeout(2500); good = pg.evaluate('window.__old === undefined')
        print(('ok   ' if good else 'FAIL ') + f'{w}x{h}', ' '.join(t.split())[:220]); bad += not good
        pg.close()
sys.exit(bool(bad))
