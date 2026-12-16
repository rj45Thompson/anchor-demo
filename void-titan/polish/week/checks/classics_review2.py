# Second fresh-eyes pass on the classics, one per argument: toggle (RUN and AUTO are not left lit once a pause or a window switch has let their key go),
# repeat (Doom Mods: a key held down while you press PAUSE does not undo the pause by auto-repeating), wipe (2048: R or New Game in a game with points asks first).
import http.server, socketserver, threading, functools, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
what = sys.argv[1]; bad = []
def ok(name, good, info=''):
    print(('ok   ' if good else 'FAIL ') + name + (' ' + str(info) if info != '' else ''))
    if not good: bad.append(name)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 1280, 'height': 640})
    go = lambda n: (pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/games/{n}/'), pg.wait_for_timeout(1800))
    if what == 'toggle':
        for n, name in (('doom', 'RUN'), ('tyrian', 'AUTO'), ('doommods', 'RUN')):
            go(n)
            sel = f'[data-name="{name}"]'
            tap = lambda: pg.evaluate("s=>document.querySelector(s).dispatchEvent(new PointerEvent('pointerdown',{cancelable:true}))", sel)
            lit = lambda: pg.evaluate("s=>document.querySelector(s).classList.contains('on')", sel)
            tap(); ok(f'{n}: {name} lights when tapped', lit())
            pg.evaluate("dispatchEvent(new Event('blur'))")
            ok(f'{n}: {name} goes dark when its key is let go', not lit())
            tap(); ok(f'{n}: one tap turns {name} back on', lit())
            tap(); ok(f'{n}: and one more turns it off', not lit())
    elif what == 'repeat':
        go('doommods'); pg.click('#start')
        pg.wait_for_function('window.__mods.state().running', timeout=90000); pg.wait_for_timeout(1500)
        cdp = pg.context.new_cdp_session(pg)
        key = lambda t, rep=False: cdp.send('Input.dispatchKeyEvent', {'type': t, 'key': 'ArrowUp', 'code': 'ArrowUp', 'windowsVirtualKeyCode': 38, 'autoRepeat': rep})
        key('rawKeyDown'); pg.wait_for_timeout(300)
        pg.click('#pause'); pg.wait_for_timeout(200)
        ok('paused', pg.evaluate('__mods.state().paused'))
        key('rawKeyDown', True); pg.wait_for_timeout(300)
        ok('still paused while the held key repeats', pg.evaluate('__mods.state().paused'))
        key('keyUp'); key('rawKeyDown'); pg.wait_for_timeout(300)
        ok('a fresh press resumes', not pg.evaluate('__mods.state().paused'))
    else:
        go('2048')
        def play():
            for i in range(60):
                if pg.evaluate('game2048.score') > 0: return
                pg.evaluate(f'game2048.move({[2,3,1,0][i % 4]})')
        play(); s = pg.evaluate('game2048.score'); ok('a game with points', s > 0, s)
        pg.keyboard.press('r'); pg.wait_for_timeout(200)
        ok('one R keeps the game', pg.evaluate('game2048.score') == s)
        ok('the button says what a second press does', 'again' in pg.inner_text('.restart-button').lower(), pg.inner_text('.restart-button'))
        pg.keyboard.press('r'); pg.wait_for_timeout(300)
        ok('a second R starts again', pg.evaluate('game2048.score') == 0)
        ok('the label is back', pg.inner_text('.restart-button') == 'New Game')
        play(); s = pg.evaluate('game2048.score')
        pg.click('.restart-button'); pg.wait_for_timeout(200)
        ok('one click on New Game keeps the game', pg.evaluate('game2048.score') == s)
        pg.click('.restart-button'); pg.wait_for_timeout(300)
        ok('a second click starts again', pg.evaluate('game2048.score') == 0)
        pg.click('.restart-button'); pg.wait_for_timeout(300)
        ok('no points: no question', pg.inner_text('.restart-button') == 'New Game')
        play(); pg.evaluate("game2048.over=true; game2048.actuate()"); pg.wait_for_timeout(1800)
        pg.click('.retry-button'); pg.wait_for_timeout(300)
        ok('Try again after a lost game is one press', pg.evaluate('game2048.score') == 0)
    b.close()
sys.exit(1 if bad else 0)
