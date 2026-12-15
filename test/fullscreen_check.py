#!/usr/bin/env python3
"""Every page a link can land on fills the phone's screen, asks for full screen on the first tap, and has ONE Back button.

py -3 test/fullscreen_check.py [screenshot-folder]      (env FS_ROOT = another checkout, to see the old behaviour fail)

Android Chrome with its address bar showing is a smaller window (915x360 landscape, 412x800 upright, 56 px bar); the bar
going away is the window growing. Needs Playwright and Google Chrome.
"""
import functools, http.server, os, socketserver, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(os.environ.get('FS_ROOT') or Path(__file__).resolve().parent.parent)
SHOTS = Path(sys.argv[1]) if len(sys.argv) > 1 else None
UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36'
SIZES = [(915, 360, 416), (412, 800, 856)]   # shown with the bar, and with the bar gone
PAGES = ['shatterbelt/', 'houseofcars/', 'tidewall/', 'dragrace/', 'jukebox/', 'games/resume-arkanoid.html', 'games/doom/', 'games/quake/',
         'games/2048/', 'games/tyrian/', 'games/jazz/', 'games/omf/']
SPY = """window.__fs = 0; Element.prototype.requestFullscreen = function () { window.__fs++; return Promise.resolve(); };"""
bad = 0


def check(ok, what):
    global bad
    if not ok:
        bad += 1
        print('FAIL', what)


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm'}

    def log_message(self, *args):
        pass


def button(page, sel, tag):
    b = page.locator(sel)
    check(b.count() == 1, f'{tag}: {b.count()} {sel} buttons, want 1')
    if b.count() != 1:
        return
    r = b.bounding_box()
    check(r['width'] >= 40 and r['height'] >= 40, f"{tag}: {sel} is {r['width']:.0f}x{r['height']:.0f}, under 40 px")
    check(r['x'] >= 0 and r['y'] >= 0 and r['y'] + r['height'] <= page.evaluate('innerHeight'), f'{tag}: {sel} is off the screen')
    op = float(b.evaluate('e => getComputedStyle(e).opacity'))
    check(0.35 <= op <= 0.55, f'{tag}: {sel} opacity {op}, want about .45')
    b.hover(); b.page.wait_for_timeout(700)
    check(float(b.evaluate('e => getComputedStyle(e).opacity')) > 0.9, f'{tag}: {sel} is not whole when hovered')


def tap_somewhere(page):
    page.touchscreen.tap(page.evaluate('innerWidth') / 2, page.evaluate('innerHeight') / 2)
    page.wait_for_timeout(200)


socketserver.ThreadingTCPServer.daemon_threads = True
server = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{server.server_address[1]}/'
if SHOTS:
    SHOTS.mkdir(parents=True, exist_ok=True)

with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome')
    for w, h, tall in SIZES:
        def new():
            c = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2.625, is_mobile=True, has_touch=True, user_agent=UA)
            c.add_init_script(SPY)
            return c, c.new_page()
        for path in PAGES:
            tag = f'{path} {w}x{h}'
            c, page = new()
            try:
                page.goto(BASE + path); page.wait_for_timeout(500)
                button(page, '#fsBack', tag)
                tap_somewhere(page)
                check(page.evaluate('window.__fs') >= 1, f'{tag}: first tap did not ask for full screen')
                page.set_viewport_size({'width': w, 'height': tall}); page.wait_for_timeout(900)
                v = page.evaluate("parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--fs-h'))")
                check(abs(v - tall) < 2, f'{tag}: --fs-h {v} does not follow the window ({tall})')
                check(page.evaluate('document.documentElement.scrollHeight') <= tall + 1 or path.startswith(('games/2048', 'jukebox', 'shatterbelt', 'games/jazz', 'games/omf')), f'{tag}: page is taller than the window')
                if SHOTS and not path.startswith('games/'):
                    page.set_viewport_size({'width': w, 'height': h}); page.screenshot(path=str(SHOTS / f"{path.strip('/').replace('/', '_')}-{w}x{h}.png"))
            except Exception as e:
                check(False, f'{tag}: {str(e).splitlines()[0]}')
            c.close()
        # the arcade's own frame: the game fills the whole window, one CLOSE, the whole screen asked for on the tap that opened it
        for g in ('games/doom/', 'games/2048/', 'shatterbelt/'):
            tag = f'overlay {g} {w}x{h}'
            c, page = new()
            try:
                page.goto(BASE + 'arcade/play.html?g=' + {'games/doom/': 'doom', 'games/2048/': '2048', 'shatterbelt/': 'shatterbelt'}[g]); page.wait_for_timeout(1200)
                fr = page.locator('#arcGame iframe').bounding_box()
                check(fr and fr['y'] <= 0.5 and fr['x'] <= 0.5 and abs(fr['height'] - h) < 1.5 and abs(fr['width'] - w) < 1.5, f'{tag}: the game is {fr}, not the whole window')
                button(page, '#arcClose', tag)
                check(page.locator('#fsBack').count() == 0, f'{tag}: a second Back button')
                if SHOTS:
                    page.screenshot(path=str(SHOTS / f"overlay-{g.strip('/').replace('/', '_')}-{w}x{h}.png"))
            except Exception as e:
                check(False, f'{tag}: {str(e).splitlines()[0]}')
            c.close()
    browser.close()
server.shutdown()
print(f'FAIL fullscreen ({bad})' if bad else 'ok   fullscreen: all checks')
sys.exit(1 if bad else 0)
