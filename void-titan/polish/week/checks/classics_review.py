# The classics wrappers' review items, one per argument: pill (TAP FOR FULL SCREEN is not laid over a start screen or the 2048 board),
# keys (a phone's start screen has no keyboard help; Jazz still says how to leave its first menu), play (Doom Mods sideways: PLAY covers
# none of the mod list), error (no signal: words for a player and TRY AGAIN, not the browser's error). SHOTS=dir saves pictures.
import http.server, socketserver, threading, functools, pathlib, sys, os
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
what = sys.argv[1]; SHOTS = os.environ.get('SHOTS'); bad = []
def ok(name, good, info=''):
    print(('ok   ' if good else 'FAIL ') + name + (' ' + str(info) if info != '' else ''))
    if not good: bad.append(name)
pages = {'pill': '2048 doom doommods quake tyrian jazz omf', 'keys': 'doom doommods quake tyrian jazz omf', 'play': 'doommods', 'error': 'doom doommods quake'}[what].split()
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    for w, h in ((844, 390), (412, 800)):
        for n in pages:
            pg = b.new_page(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True)
            pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/games/{n}/'); pg.wait_for_timeout(2200)
            at = f'{n} {w}x{h}: '
            if what == 'pill':
                ok(at + 'no full-screen pill over the page', pg.evaluate("(()=>{const e=document.querySelector('#fsPrompt');return !e||!e.getClientRects().length})()"))
            elif what == 'keys':
                t = pg.evaluate("document.body.innerText")
                hit = [x for x in ('Ctrl', 'Shift', 'Esc', 'W A S D', 'Space') if x in t]
                ok(at + 'no keyboard help', not hit, hit)
                if n == 'jazz': ok(at + 'says MENU closes Gameplay options', 'MENU closes it' in t)
            elif what == 'play':
                if w > h:
                    r = pg.evaluate("""(()=>{const s=document.querySelector('#start').getBoundingClientRect();return [...document.querySelectorAll('#mods label')].map(e=>e.getBoundingClientRect())
                      .filter(e=>e.left<s.right&&e.right>s.left&&e.top<s.bottom&&e.bottom>s.top).length})()""")
                    ok(at + 'PLAY covers no mod', r == 0, r)
                ok(at + 'PLAY is on screen', pg.evaluate("(()=>{const s=document.querySelector('#start').getBoundingClientRect();return w=s.top>=0&&s.bottom<=innerHeight&&s.right<=innerWidth})()") or h > w)
            else:
                pg.route('**/*', lambda r: r.abort())
                pg.evaluate("document.querySelector('#start').click()"); pg.wait_for_timeout(3500)
                t = pg.evaluate("document.body.innerText")
                ok(at + 'says to check the connection', 'connection' in t, t[:160].replace('\n', ' '))
                ok(at + 'shows no browser error text', not any(x in t for x in ('fetch', 'did not start', 'emulator', 'engine', '.zip', '.js')))
                ok(at + 'offers TRY AGAIN', 'TRY AGAIN' in t)
            if SHOTS: pg.screenshot(path=f'{SHOTS}/{what}-{n}-{w}.png')
            pg.close()
    b.close()
sys.exit(1 if bad else 0)
