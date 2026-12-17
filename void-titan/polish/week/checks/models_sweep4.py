# Fourth models and pictures sweep, one page per argument (arcade, school, swarmbreak): the pictures arcade/fit.js draws (the full-screen
# prompt's plate, BACK) come from arcade/ui/ on pages that set <base href> to another folder, on a phone. A 404 is an invisible button.
import http.server, socketserver, threading, functools, pathlib, sys, os, re
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, *a): pass
srv = S(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
what = sys.argv[1]; SHOTS = os.environ.get('SHOTS'); bad = []
def ok(name, good, info=''):
    print(('ok   ' if good else 'FAIL ') + name + (' ' + str(info) if info != '' else ''))
    if not good: bad.append(name)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')
    pg = b.new_page(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True)
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/{what}/'); pg.wait_for_timeout(4500)
    urls = pg.evaluate("""()=>[...document.querySelectorAll('#fsPrompt,#fsBack,#fsBack *')].flatMap(e=>[e.style.backgroundImage,e.src||'']).join(' ')""")
    urls = sorted(set(re.findall(r'http[^" )]+\.webp', urls)))
    ok(what + ': fit.js drew a picture', bool(urls))
    for u in urls:
        st = pg.evaluate("u=>fetch(u).then(r=>r.status)", u)
        ok(f'{what}: {u.split("/", 3)[3]} loads', st == 200, st)
    if SHOTS: pg.screenshot(path=f'{SHOTS}/{what}.png')
    b.close()
srv.shutdown()
sys.exit(1 if bad else 0)
