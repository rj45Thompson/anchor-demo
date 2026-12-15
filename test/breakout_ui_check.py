"""Resume Breakout: pause, a HUD nothing runs through, readable screens, recorded sound.
    py -3 test/breakout_ui_check.py"""
import functools, http.server, os, socketserver, sys, threading
from playwright.sync_api import sync_playwright

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
srv.daemon_threads = True
threading.Thread(target=srv.serve_forever, daemon=True).start()
bad = []
def ok(cond, what):
    print(('ok   ' if cond else 'FAIL ') + what)
    if not cond: bad.append(what)

SNAP = "() => ({ state, t, crawl: __bx.crawl, lives })"
RECT = """(sel) => { const e = document.querySelector(sel); if (!e) return null;
  const r = e.getBoundingClientRect(), s = getComputedStyle(e);
  return { x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height, vis: s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0.05,
           fs: parseFloat(s.fontSize), bg: s.backgroundColor }; }"""
def inside(a, w, h): return a and a['x'] >= -1 and a['y'] >= -1 and a['r'] <= w + 1 and a['b'] <= h + 1
def hit(a, b): return a['x'] < b['r'] and b['x'] < a['r'] and a['y'] < b['b'] and b['y'] < a['b']

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    for dev, vp, kw in (('844x390', (844, 390), dict(has_touch=True, is_mobile=True)),
                        ('412x800', (412, 800), dict(has_touch=True, is_mobile=True)),
                        ('1280x720', (1280, 720), {})):
        W, H = vp
        pg = b.new_page(viewport=dict(width=W, height=H), **kw)
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/games/resume-arkanoid.html')
        pg.wait_for_timeout(2500)
        # start screen: one card that fits, a START that is reachable, the look panel out of the way
        card = pg.evaluate(RECT, '#start .card'); go = pg.evaluate(RECT, '#go')
        ok(inside(card, W, H), f'{dev}: the start card fits the screen without scrolling')
        ok(inside(go, W, H) and go['h'] >= 36, f'{dev}: START is visible and big enough to press')
        ok(pg.evaluate("!!document.getElementById('aboutBtn')"), f'{dev}: the biography sits behind an About button')
        lp = pg.evaluate(RECT, '#lookPanel')
        ok(not lp or not lp['vis'], f'{dev}: the look panel is hidden on the start screen')
        ok(pg.evaluate("Math.min(...[...document.querySelectorAll('#start .card *')].filter(e => e.childElementCount === 0 && e.textContent.trim()).map(e => parseFloat(getComputedStyle(e).fontSize)))") >= 11,
           f'{dev}: no start text under 11px')
        pg.click('#go'); pg.wait_for_timeout(400); pg.keyboard.press('x'); pg.wait_for_timeout(2500)
        ok(pg.evaluate('state') == 'play', f'{dev}: playing')
        # the HUD strip: opaque, everything in it inside the screen and clear of everything else in it
        bar = pg.evaluate(RECT, '#top')
        ok(bar and bar['bg'].startswith('rgb(') or (bar and bar['bg'].endswith(', 1)')), f'{dev}: the HUD strip is opaque ({bar and bar["bg"]})')
        parts = {k: pg.evaluate(RECT, s) for k, s in (('pause', '#pauseBtn'), ('sound', '#sndBtn'), ('title', '#title'), ('score', '#stats'))}
        ok(all(v and v['vis'] and inside(v, W, H) for k, v in parts.items() if not (k == 'title' and W < 1000)), f'{dev}: pause, sound, counters are on screen')
        names = [k for k, v in parts.items() if v and v['vis']]
        clash = [(x, y) for i, x in enumerate(names) for y in names[i + 1:] if hit(parts[x], parts[y])]
        ok(not clash, f'{dev}: no HUD part sits on another {clash}')
        ok(parts['pause'] and parts['pause']['h'] >= 30 and parts['pause']['w'] >= 30, f'{dev}: the pause button is a finger-sized target')
        ok(bar and all(parts[k]['b'] <= bar['b'] + 1 for k in parts if parts[k] and parts[k]['vis']), f'{dev}: the HUD stays inside its strip')
        pg.evaluate("banner('CAMERA: CHASE')"); pg.wait_for_timeout(600)
        bn = pg.evaluate(RECT, '#banner')
        ok(bn and not hit(bn, bar) and not any(hit(bn, v) for v in parts.values() if v), f'{dev}: the camera message sits clear of the HUD')
        lp = pg.evaluate(RECT, '#lookPanel'); ok(lp and lp['vis'], f'{dev}: the look panel is there during play')
        ok(pg.evaluate("document.getElementById('lookPanel').classList.contains('shut')"), f'{dev}: the look knobs start closed')
        ok(pg.evaluate("Math.min(...[...document.querySelectorAll('#lookPanel .knob *')].filter(e => e.textContent.trim() && e.childElementCount === 0).map(e => parseFloat(getComputedStyle(e).fontSize)))") >= 11, f'{dev}: knob text 11px or more')
        # pause: Esc, P, the button; the world stops; Resume carries on
        for how in ('Escape', 'p', 'button'):
            before = pg.evaluate(SNAP)
            if how == 'button': pg.click('#pauseBtn')
            else: pg.keyboard.press(how)
            pg.wait_for_timeout(200)
            ok(pg.evaluate('state') == 'paused', f'{dev}: {how} pauses')
            a = pg.evaluate(SNAP); pg.wait_for_timeout(2200); c = pg.evaluate(SNAP)
            ok(a['t'] == c['t'] and a['crawl'] == c['crawl'] and a['lives'] == c['lives'], f'{dev}: nothing moves while paused ({how})')
            rs = pg.evaluate(RECT, '#resume'); rt = pg.evaluate(RECT, '#restart')
            ok(inside(rs, W, H) and inside(rt, W, H) and rs['vis'], f'{dev}: Resume and Restart are on screen')
            if how == 'button': pg.click('#resume')
            else: pg.keyboard.press(how)
            pg.wait_for_timeout(300)
            ok(pg.evaluate('state') == 'play', f'{dev}: {how} resumes')
        # a hidden tab pauses by itself
        pg.evaluate("Object.defineProperty(document, 'hidden', {configurable: true, get: () => true}); document.dispatchEvent(new Event('visibilitychange'))")
        pg.wait_for_timeout(200)
        ok(pg.evaluate('state') == 'paused', f'{dev}: a hidden tab pauses')
        pg.evaluate("Object.defineProperty(document, 'hidden', {configurable: true, get: () => false}); document.dispatchEvent(new Event('visibilitychange'))")
        pg.click('#resume'); pg.wait_for_timeout(200)
        # restart from pause
        pg.keyboard.press('Escape'); pg.wait_for_timeout(150); pg.click('#restart'); pg.wait_for_timeout(300)
        ok(pg.evaluate('state') == 'play' and pg.evaluate('lives') == 5, f'{dev}: restart starts a fresh run')
        # end screens
        for win in (False, True):
            pg.evaluate(f"document.getElementById('end').classList.add('hide'); state='play'; endGame({str(win).lower()})"); pg.wait_for_timeout(300)
            ag = pg.evaluate(RECT, '#again'); card = pg.evaluate(RECT, '#end .card')
            ok(inside(ag, W, H) and ag['vis'] and ag['h'] >= 36, f'{dev}: PLAY AGAIN is visible ({"win" if win else "lose"})')
            ok(inside(card, W, H), f'{dev}: the {"win" if win else "game over"} card fits')
            lp = pg.evaluate(RECT, '#lookPanel'); ok(not lp or not lp['vis'], f'{dev}: no look panel over the end screen')
        ok(not errs, f'{dev}: no page errors {errs[:2]}')
        pg.close()
    b.close()
# recorded sound: the effects and the music are files from the repo's CC0 sets, none is built from oscillators
src = open(os.path.join(ROOT, 'games', 'resume-arkanoid.html'), encoding='utf-8').read()
ok('createOscillator' not in src, 'sound: no synthesized voices left')
import re
files = set(re.findall(r"\b(?:f|MUSIC):\s*(?:DIR \+ )?'([\w\-]+\.ogg)'", src))
ok(len(files) >= 8, f'sound: {len(files)} recorded files are used')
ok(all(os.path.isfile(os.path.join(ROOT, 'games', 'assets', 'audio', f)) for f in files), 'sound: every file used is in the repo')
print('all pass' if not bad else f'{len(bad)} failed')
sys.exit(1 if bad else 0)
