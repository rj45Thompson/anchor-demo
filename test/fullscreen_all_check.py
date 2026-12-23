#!/usr/bin/env python3
"""Every playable page asks for full screen as early as a browser allows, and the arcade's invite never covers the screen.

py -3 test/fullscreen_all_check.py [screenshot-folder]

Android Chrome (touch, 412x800): each page gets a 'TAP FOR FULL SCREEN' pill that lets taps through, asks for full screen on the
first tap, asks again on the next tap after full screen was left, links a fullscreen web manifest and sets a theme colour.
iPhone Safari: no pill (it has no full-screen API), one 'Add to Home Screen' hint. Then a party invite is simulated in the arcade
at four phone sizes and its panel has to be a compact card with a close X that leaves the top buttons alone.
"""
import functools, http.server, os, socketserver, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(os.environ.get('FS_ROOT') or Path(__file__).resolve().parent.parent)
SHOTS = Path(sys.argv[1]) if len(sys.argv) > 1 else None
UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36'
IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1'
SKIP = ('node_modules', '_shots', 'thumbs', '/tests/', '/test/', '/polish/', 'spec_check', '/models/', '/assets/', 'LICENSE', '/3d/', 'games/dos/', 'games/doommods/', 'games/tyrian/', 'games/jazz/', 'games/omf/', 'games/quake/', 'games/doom/', 'games/2048/', '/dragrace/', 'postprocessing', '.wrangler', 'agentbox')
# one page of every family is enough to know the shared script does its job; EVERY page must carry the script (checked from the files)
SPY = """window.__fs = 0; window.__fe = null;
Object.defineProperty(document, 'fullscreenElement', {get: () => window.__fe, configurable: true});
Element.prototype.requestFullscreen = function () { window.__fs++; window.__fe = this; document.dispatchEvent(new Event('fullscreenchange')); return Promise.resolve(); };
document.exitFullscreen = function () { window.__fe = null; document.dispatchEvent(new Event('fullscreenchange')); return Promise.resolve(); };"""
bad = 0


def check(ok, what):
    global bad
    if not ok:
        bad += 1
        print('FAIL', what)


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json'}

    def log_message(self, *args):
        pass


def pages():
    out = []
    for f in sorted(ROOT.rglob('*.html')):
        r = f.relative_to(ROOT).as_posix()
        if any(s.strip('/') in r for s in SKIP if s.startswith('/') is False) or any(s in '/' + r for s in SKIP if s.startswith('/')):
            continue
        out.append(r)
    return out


# the script must be on every playable page (the cabinet pages that a game's own folder serves are listed here by hand)
PLAYABLE = ['games/doom/index.html', 'games/doommods/index.html', 'games/quake/index.html', 'games/2048/index.html', 'games/tyrian/index.html',
            'games/jazz/index.html', 'games/omf/index.html', 'dragrace/index.html', 'games/resume-arkanoid.html']
socketserver.ThreadingTCPServer.daemon_threads = True
server = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(ROOT)))
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{server.server_address[1]}/'
if SHOTS:
    SHOTS.mkdir(parents=True, exist_ok=True)
allp = pages() + PLAYABLE
for r in ([] if os.environ.get('FS_SAMPLE') else allp):
    t = (ROOT / r).read_text(encoding='utf-8', errors='replace')
    if '<head' in t.lower():
        check('fit.js' in t, f'{r}: does not load fit.js')
check(os.environ.get('FS_SAMPLE') or (ROOT / 'arcade/manifest.webmanifest').exists(), 'arcade/manifest.webmanifest is missing')

with sync_playwright() as p:
    browser = p.chromium.launch(channel='chrome')

    def ctx(ua, w=412, h=800):
        c = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2.625, is_mobile=True, has_touch=True, user_agent=ua)
        c.add_init_script(SPY)
        return c, c.new_page()

    def tap(page):
        page.touchscreen.tap(3, page.evaluate('innerHeight') - 3)   # a corner: the middle of a page can be a link
        page.wait_for_timeout(250)

    sample = ['arcade/index.html', 'index.html', 'tidewall/index.html', 'houseofcars/index.html', 'jukebox/index.html', 'shatterbelt/index.html',
              'school/index.html', 'bomber/index.html', 'minebot/index.html', 'dragrace/index.html', 'games/doom/index.html', 'games/quake/index.html',
              'void-titan/index.html', 'headhunt/index.html', 'harness/gatefly/index.html', 'arena/index.html']
    ONLY = os.environ.get('FS_SAMPLE')   # another checkout (the starfighter repo): FS_ROOT=D:/code/starfighter-fs2 FS_SAMPLE=index.html,remix/index.html
    if ONLY:
        sample = ONLY.split(',')
    for path in sample:
        tag = path
        c, page = ctx(UA)
        try:
            page.goto(BASE + path, wait_until='domcontentloaded'); page.wait_for_timeout(900)
            check(page.evaluate('!!window.arcFit'), f'{tag}: arcFit is not loaded')
            check(page.evaluate("!!document.querySelector('link[rel=manifest]')"), f'{tag}: no manifest link')
            check(page.evaluate("!!document.querySelector('meta[name=theme-color]')"), f'{tag}: no theme-color')
            pr = page.locator('#fsPrompt'); hall = path == 'arcade/index.html'   # the hall offers full screen in its MENU, not over the picture (12-22)
            if hall: check(pr.count() == 0, f'{tag}: the full-screen prompt lies over the hall')
            else: check(pr.count() == 1 and pr.is_visible(), f'{tag}: no TAP FOR FULL SCREEN prompt')
            if pr.count() == 1:
                check('FULL SCREEN' in pr.inner_text().upper(), f'{tag}: prompt text {pr.inner_text()!r}')
                check(pr.evaluate('e => getComputedStyle(e).pointerEvents') == 'none', f'{tag}: the prompt blocks taps')
                r = pr.bounding_box()
                check(r['height'] <= 60 and r['width'] <= 330, f'{tag}: prompt is {r["width"]:.0f}x{r["height"]:.0f}, too big')
            if SHOTS:
                page.screenshot(path=str(SHOTS / ('prompt-' + path.replace('/', '_') + '.png')))
            tap(page)
            check(page.evaluate('window.__fs') >= 1, f'{tag}: first tap did not ask for full screen')
            check(page.locator('#fsPrompt').count() == 0 or not page.locator('#fsPrompt').is_visible(), f'{tag}: prompt stays after full screen')
            page.evaluate('document.exitFullscreen()'); page.wait_for_timeout(200)
            n = page.evaluate('window.__fs'); tap(page)
            check(page.evaluate('window.__fs') > n, f'{tag}: a tap after leaving full screen did not ask again')
        except Exception as e:
            check(False, f'{tag}: {str(e).splitlines()[0]}')
        c.close()
    if os.environ.get('FS_SAMPLE'):
        browser.close(); server.shutdown(); print(f'FAIL fullscreen_all ({bad})' if bad else 'ok   fullscreen_all: all checks'); sys.exit(1 if bad else 0)
    # iPhone: no pill, one hint
    c, page = ctx(IOS)
    try:
        page.goto(BASE + 'tidewall/index.html', wait_until='domcontentloaded'); page.wait_for_timeout(900)
        check(page.locator('#fsPrompt').count() == 0, 'iOS: shows the full-screen pill (Safari has no such thing)')
        check(page.locator('#fsHint').count() == 1, 'iOS: no Add to Home Screen hint')
        check(page.evaluate("!!document.querySelector('meta[name=apple-mobile-web-app-capable]')"), 'iOS: no apple-mobile-web-app-capable')
        tap(page); check(page.evaluate('window.__fs') == 0, 'iOS: asked for full screen')
    except Exception as e:
        check(False, f'iOS: {str(e).splitlines()[0]}')
    c.close()

    # the invite: a compact card, closable, clear of the top bar
    for w, h in [(412, 800), (360, 640), (390, 844), (844, 390)]:
        tag = f'invite {w}x{h}'
        c = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, is_mobile=True, has_touch=True, user_agent=UA)
        page = c.new_page()
        try:
            page.goto(BASE + 'arcade/?offline'); page.wait_for_function('window.__arcade', timeout=30000); page.wait_for_timeout(2500)
            page.evaluate("document.querySelector('#lobby').classList.remove('offline'); __arcade.lobby.onMsg({t:'invite',from:7,name:'Somebody With A Rather Long Name'})")
            page.wait_for_timeout(400)
            b = page.locator('#lInviteBox'); check(b.is_visible(), f'{tag}: invite box not shown')
            r = b.bounding_box()
            check(r['height'] <= 0.4 * h, f'{tag}: invite is {r["height"]:.0f} px = {100 * r["height"] / h:.0f}% of the height, want <= 40%')
            check(r['x'] >= 0 and r['y'] >= 0 and r['x'] + r['width'] <= w + 0.5 and r['y'] + r['height'] <= h + 0.5, f'{tag}: invite is off the screen')
            top = page.evaluate("(() => { const r = document.querySelector('.ltop').getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; })()")
            check(not (r['y'] < top[3] and r['y'] + r['height'] > top[1] and r['x'] < top[2] and r['x'] + r['width'] > top[0]), f'{tag}: invite covers the top bar (Games/Menu)')
            x = page.locator('#lDecline'); check(x.count() == 1 and x.is_visible(), f'{tag}: no close X')
            if x.count() == 1:
                xr = x.bounding_box(); check(xr['width'] >= 40 and xr['height'] >= 40, f'{tag}: X is {xr["width"]:.0f}x{xr["height"]:.0f}')
            if SHOTS:
                page.screenshot(path=str(SHOTS / f'invite-{w}x{h}.png'))
            # other panels, open: party with members + chat, none over half the screen
            page.evaluate("document.querySelector('#lChat').classList.add('open'); document.querySelector('#lobby .lparty').classList.add('open')")
            page.wait_for_timeout(200)
            for sel in ('.lparty', '#lChat', '#lInviteBox'):
                e = page.locator(sel)
                if e.is_visible():
                    q = e.bounding_box(); check(q['height'] <= 0.4 * h + 1, f'{tag}: {sel} is {100 * q["height"] / h:.0f}% of the height')
            ids = page.evaluate("[...document.querySelectorAll('#lobby .lp')].filter(e=>e.checkVisibility()).map(e=>{const r=e.getBoundingClientRect();return [e.id||e.className,r.left,r.top,r.right,r.bottom]})")
            for i, a in enumerate(ids):
                for bb in ids[i + 1:]:
                    ov = min(a[3], bb[3]) - max(a[1], bb[1]) > 4 and min(a[4], bb[4]) - max(a[2], bb[2]) > 4
                    check(not ov, f'{tag}: panels {a[0]} and {bb[0]} overlap')
            if SHOTS:
                page.screenshot(path=str(SHOTS / f'panels-{w}x{h}.png'))
            if x.count() == 1:
                x.tap(); page.wait_for_timeout(300); check(not b.is_visible(), f'{tag}: X did not close the invite')
        except Exception as e:
            check(False, f'{tag}: {str(e).splitlines()[0]}')
        c.close()
    browser.close()
server.shutdown()
print(f'FAIL fullscreen_all ({bad})' if bad else 'ok   fullscreen_all: all checks')
sys.exit(1 if bad else 0)
