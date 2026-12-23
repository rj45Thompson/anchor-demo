# A new player's first minute, at three sizes: when pirates arrive and the drone has no shooting rule, one press teaches it, and it kills one.
#   py -3 minebot/checks/first-minute.py [screenshot-folder]
import os
QS = os.environ.get('MB_QS', '')   # '' = the 3D look, '?oldlook=1' = the flat one
import functools, http.server, pathlib, socketserver, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
SHOTS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, *a): pass
s = S(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=s.serve_forever, daemon=True).start()
def fresh(pg):
    pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(1200)
def paused_while_open(pg, press):
    # play-test 12-17: the base was lost while the words box was still up
    fresh(pg); press('#start'); pg.wait_for_timeout(600)
    for opener, what in (('#tellbtn', 'the words box'), ('#add', 'the new-rule picker'), ('.pick >> nth=0', 'a rule picker')):
        press(opener)
        a = pg.evaluate('__minebot.w.t'); pg.wait_for_timeout(1500); b = pg.evaluate('__minebot.w.t')
        if b != a: raise AssertionError(f'the shift ran {b - a:.1f}s while {what} was open')
        if SHOTS and opener == '#tellbtn': pg.screenshot(path=str(SHOTS / f"paused_{pg.viewport_size['width']}.png"))
        press('#close'); pg.wait_for_timeout(700)
        if pg.evaluate('__minebot.w.t') <= b: raise AssertionError(f'the shift did not go on after {what} was closed')
def sentence_keeps_rules(pg, press):
    # play-test 12-17: this sentence left one rule, shoot; mine and sell were gone
    fresh(pg); press('#start'); press('#tellbtn'); pg.fill('#words', 'shoot pirates and mine rocks'); press('#prog')
    got = pg.evaluate("__minebot.rules.map(r => r.c + ':' + r.a).join(' ')")
    if got != 'enemy_near:SHOOT cargo_full:SELL always:MINE': raise AssertionError('"shoot pirates and mine rocks" left the drone with: ' + got)
def full_says_why(pg, press):
    # play-test 12-17: sell rule deleted, the drone filled up and floated with no word about selling
    fresh(pg); press('#start'); press('.rule >> nth=0 >> [data-m=x]')
    pg.evaluate('__minebot.w.nextWave = 1e9; __minebot.w.drone.cargo = 14'); pg.wait_for_timeout(700)
    why = pg.inner_text('#why').lower()
    if 'full' not in why or 'sell' not in why: raise AssertionError('full cargo with no sell rule says only: ' + why)
    if not pg.locator('#teachgo').is_visible() or 'sell' not in pg.inner_text('#teachgo').lower(): raise AssertionError('no one-tap sell rule is offered')
    if SHOTS: pg.screenshot(path=str(SHOTS / f"full_{pg.viewport_size['width']}.png"))
    press('#teachgo')
    if not pg.evaluate("__minebot.rules.some(r => r.c === 'cargo_full' && r.a === 'SELL')"): raise AssertionError('the press did not add the sell rule')
    pg.wait_for_function('__minebot.w.money > 0', timeout=15000)
bad = 0
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True)
    for name, w, h, t in (('desk', 1280, 720, False), ('land', 915, 412, True), ('up', 412, 915, True)):
        c = b.new_context(viewport={'width': w, 'height': h}, has_touch=t, is_mobile=t); pg = c.new_page()
        press0 = (lambda q: pg.locator(q).tap()) if t else (lambda q: pg.locator(q).click())
        def press(q, press0=press0, pg=pg):   # in the 3D look the cards are closed until RULES is pressed
            import re
            if re.match(r'(#tellbtn|#add|\.pick|\.rule)', q) and pg.locator('#rbtn').count() and not pg.evaluate("document.querySelector('#brain').classList.contains('open')"): press0('#rbtn'); pg.wait_for_timeout(300)
            press0(q)
        pg.goto('http://127.0.0.1:%d/minebot/%s' % (s.server_address[1], QS)); pg.wait_for_timeout(1200)
        why = ''
        try:
            if pg.locator('#teach').is_visible(): raise AssertionError('the offer shows before any pirate has come')
            seen = pg.inner_text('body').lower()
            for note in ('plugs in here', 'for now;', 'todo'):
                if note in seen: raise AssertionError(f'a note about unbuilt work is on the screen: "{note}"')
            fit = pg.evaluate("(()=>{const q=s=>document.querySelector(s).getBoundingClientRect();const a=q('#cv'),b=q('#brain');return {field:a.width*a.height/(innerWidth*innerHeight),inside:a.top>=0&&a.bottom<=innerHeight+1&&b.bottom<=innerHeight+1&&b.right<=innerWidth+1}})()")
            if not fit['inside'] or fit['field'] < 0.5: raise AssertionError(f'the field and the rules are not on one screen with the field the bigger part: {fit}')
            press('#start')
            pg.locator('#teach').wait_for(state='visible', timeout=40000)
            if SHOTS: pg.screenshot(path=str(SHOTS / f'firstmin_{name}.png'))
            press('#teachgo')
            pg.locator('#teach').wait_for(state='hidden', timeout=5000)
            pg.wait_for_function('__minebot.w.kills >= 1', timeout=60000)
            if name == 'desk':
                press('#tellbtn'); pg.fill('#words', 'When my cargo is full, sell it. Run home when I am hurt, shoot pirates that are near, build turrets when I can afford them, mine ore.')
                press('#prog'); pg.evaluate("scrollTo(0, 1e6)"); pg.wait_for_timeout(400)
                r = pg.evaluate("(()=>{const b=document.querySelector('#cv').getBoundingClientRect();return [Math.round(b.top),Math.round(b.bottom),innerHeight,scrollY]})()")
                if r[0] < 0 or r[1] > r[2]: raise AssertionError(f'with five rules and the page scrolled to the words box the battle is cut off: {r}')
                if SHOTS: pg.screenshot(path=str(SHOTS / 'firstmin_desk_watch.png'))
        except Exception as e: why = str(e).splitlines()[0]; bad += 1
        if not why and name != 'desk':
            try:
                pg.reload(); pg.wait_for_timeout(800); pg.evaluate('localStorage.clear()'); pg.reload(); pg.wait_for_timeout(1200)
                press('#start'); press('#speed'); press('#speed')
                pg.locator('#fix').wait_for(state='visible', timeout=60000)
                said = pg.inner_text('#cover')
                if 'no rule for pirates' not in said: raise AssertionError('the loss does not say what was missing: ' + said[:160])
                if SHOTS: pg.locator('#cv').scroll_into_view_if_needed(); pg.screenshot(path=str(SHOTS / f'loss_{name}.png'))
                press('#fix')
                if not pg.evaluate("__minebot.rules.some(r => r.a === 'SHOOT')"): raise AssertionError('the press did not add the shooting rule')
                if pg.locator('#cover').is_visible(): raise AssertionError('the press did not start the next shift')
            except Exception as e: why = str(e).splitlines()[0]; bad += 1
        print(('FAIL ' if why else 'ok   ') + f'{name}: pirates arrive, one press teaches the drone, it kills one  {why}', flush=True)
        for label, fn in (('the shift waits while you type or pick', paused_while_open), ('a sentence with "and" keeps both halves and the sell rule', sentence_keeps_rules), ('full cargo with no sell rule says so, one press fixes it', full_says_why), ):
            err = ''
            try: fn(pg, press)
            except Exception as e: err = str(e).splitlines()[0]; bad += 1
            print(('FAIL ' if err else 'ok   ') + f'{name}: {label}  {err}', flush=True)
        c.close()
    b.close()
sys.exit(1 if bad else 0)
