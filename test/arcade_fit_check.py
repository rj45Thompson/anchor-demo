#!/usr/bin/env python3
"""The DOS and 2048 cabinets on Android phones, in the system Chrome with touch and a high pixel ratio.

py -3 test/arcade_fit_check.py [screenshot-folder]

Sizes are what is left of a phone's screen with the browser's address bar showing. Each game is opened directly
and through the arcade's overlay (the town street uses the same overlay). Needs Playwright and Google Chrome.
"""
import functools, http.server, socketserver, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
SHOTS = Path(sys.argv[1]) if len(sys.argv) > 1 else None
SIDEWAYS = [(915, 360, 2.625), (800, 340, 3), (740, 300, 3.5), (640, 280, 3)]
UPRIGHT = [(412, 800, 2.625), (360, 600, 3.5)]
UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36'
# remembers that the page asked to be turned sideways (a desktop Chrome cannot do it)
SPY = "if(window.ScreenOrientation){ScreenOrientation.prototype.lock=function(o){window.__lock=o;return Promise.resolve()}}"
RECTS = """() => [...document.querySelectorAll('#screen,#dpad,#buttons .key,#menu .key,#top button')]
  .filter((e) => e.checkVisibility()).map((e) => { const r = e.getBoundingClientRect();
  return {n: e.id || e.dataset.name || e.textContent, x: r.left, y: r.top, r: r.right, b: r.bottom}; })"""

bad = 0


def check(ok, what):
    global bad
    if not ok:
        bad += 1
        print('FAIL', what)


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript',
                      '.mjs': 'text/javascript', '.wasm': 'application/wasm'}

    def log_message(self, *args):
        pass


def shot(page, name):
    if SHOTS:
        page.screenshot(path=str(SHOTS / (name + '.png')))


def layout(frame, tag, width, height):
    """every control on the screen, none on another or on the picture, the picture as big as it can be"""
    size = frame.evaluate('[innerWidth, innerHeight]')
    rects = frame.evaluate(RECTS)
    for a in rects:
        check(a['x'] >= -1 and a['y'] >= -1 and a['r'] <= size[0] + 1 and a['b'] <= size[1] + 1, f"{tag}: {a['n']} is off the screen")
    for i, a in enumerate(rects):
        for b in rects[i + 1:]:
            over = min(a['r'], b['r']) - max(a['x'], b['x']) > 1 and min(a['b'], b['b']) - max(a['y'], b['y']) > 1
            check(not over, f"{tag}: {a['n']} and {b['n']} overlap")
    pic = next(a for a in rects if a['n'] == 'screen')
    w, h = pic['r'] - pic['x'], pic['b'] - pic['y']
    check(abs(w / h - 4 / 3) < 0.02, f'{tag}: picture is {w:.0f}x{h:.0f}, not 4:3')
    if width > height:
        want = min(height, (width - 2 * 172) * 3 / 4)   # the whole screen's height: nothing above the game takes any
        check(h >= want - 3, f'{tag}: picture is {h:.0f} high, the screen has room for {want:.0f}')
    else:
        want = min(width, (height - 330) * 4 / 3)
        check(w >= want - 3, f'{tag}: picture is {w:.0f} wide, the screen has room for {want:.0f}')
        check(frame.locator('#turn').is_visible() and 'sideways' in frame.locator('#turn').inner_text(), f'{tag}: upright, and nothing says to turn the phone')


def doom(page, base, tag, width, height, via_overlay):
    if via_overlay:   # a bare page under the overlay: the arcade room would open an overlay of its own
        page.route(base + 'arcade/_host.html', lambda route: route.fulfill(content_type='text/html',
                   body='<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><body>'))
        page.goto(base + 'arcade/_host.html')
        page.evaluate("""async (base) => { const o = await import(base + 'arcade/overlay.js'), r = await import(base + 'arcade/room.js');
          window.__o = o.createGameOverlay(); window.__o.open(r.CABINETS.find((c) => c.id === 'doom')); }""", base)
        page.wait_for_selector('#arcGame iframe')
        frame = page.wait_for_selector('#arcGame iframe').content_frame()
    else:
        page.goto(base + 'games/doom/')
        frame = page.main_frame
    frame.wait_for_selector('#start')
    seen = frame.evaluate("(() => { const r = document.querySelector('#start').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })()")
    check(seen, f'{tag}: PLAY is off the screen')
    shot(page, tag + '-intro')
    frame.tap('#start')
    frame.wait_for_function('window.__dos.state().frames > 40', timeout=60000)
    page.wait_for_timeout(1200)
    check(frame.evaluate('!!document.fullscreenElement'), f'{tag}: PLAY did not ask for full screen')
    check(frame.evaluate('window.__lock') == 'landscape', f'{tag}: PLAY did not ask to turn sideways')
    check(frame.locator('#full').is_visible(), f'{tag}: no full-screen button')
    if frame.evaluate('!!document.fullscreenElement'):   # measure as when Android refuses it, or the player leaves it
        frame.evaluate('document.exitFullscreen()')
        page.wait_for_timeout(500)
    shot(page, tag + '-game')
    layout(frame, tag, width, height)
    # turning the phone while playing re-fits the picture
    other = (412, 800) if width > height else (800, 340)
    page.set_viewport_size({'width': other[0], 'height': other[1]})
    page.wait_for_timeout(700)
    layout(frame, tag + ' turned', *other)
    shot(page, tag + '-turned')
    page.set_viewport_size({'width': width, 'height': height})
    page.wait_for_timeout(700)
    layout(frame, tag + ' turned back', width, height)
    if via_overlay:
        close = frame.locator('#close') if frame.locator('#close').count() else page.locator('#arcClose')
        check(close.is_visible(), f'{tag}: no CLOSE to be seen')
        if close.is_visible():
            close.tap()
            page.wait_for_timeout(300)
            check(page.locator('#arcGame iframe').count() == 0, f'{tag}: CLOSE did not close')


def t2048(page, base, tag, width, height):
    page.goto(base + 'games/2048/')
    page.wait_for_timeout(500)
    for sel in ('.game-container', '.restart-button', '.sound', '.arrows button', '#full'):
        items = page.locator(sel)
        check(items.count() > 0, f'{tag}: {sel} is missing')
        for i in range(items.count()):
            r = items.nth(i).bounding_box()
            check(bool(r) and r['x'] >= -1 and r['y'] >= -1 and r['x'] + r['width'] <= width + 1 and r['y'] + r['height'] <= height + 1,
                  f'{tag}: {sel} is off the screen')
    board = page.locator('.game-container').bounding_box()
    check(board['width'] >= min(width, height) - 16, f"{tag}: board is {board['width']:.0f} wide")
    shot(page, tag)


socketserver.ThreadingTCPServer.daemon_threads = True
server = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{server.server_address[1]}/'
if SHOTS:
    SHOTS.mkdir(parents=True, exist_ok=True)

with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome')
    for width, height, ratio in SIDEWAYS + UPRIGHT:
        for name, via in (('direct', False), ('overlay', True), ('2048', False)):
            tag = f'{name} {width}x{height}'
            context = browser.new_context(viewport={'width': width, 'height': height}, device_scale_factor=ratio,
                                          is_mobile=True, has_touch=True, user_agent=UA)
            context.add_init_script(SPY)
            page = context.new_page()
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            try:
                if name == '2048':
                    t2048(page, BASE, tag, width, height)
                else:
                    doom(page, BASE, tag, width, height, via)
            except Exception as e:
                check(False, f'{tag}: {str(e).splitlines()[0]}')
            check(not errors, f'{tag}: page errors {errors[:2]}')
            context.close()
    browser.close()
server.shutdown()
print(f'FAIL arcade fit ({bad})' if bad else 'ok   arcade fit: all checks')
sys.exit(1 if bad else 0)
