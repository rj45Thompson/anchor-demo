# Juke Box Legend's fifth review, one case each: py -3 polish/week/checks/jukebox_review5.py end|ask|thumb
import http.server, socketserver, threading, functools, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]; case = sys.argv[1]
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
bad = []
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
    c = b.new_context(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True, service_workers='block'); pg = c.new_page()
    c.route('**/*', lambda r: r.continue_() if r.request.url.startswith('http://127.0.0.1') else r.abort())
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/jukebox/?wizard=off')
    pg.wait_for_function("() => window.jukebox && jukebox.bundle && jukebox.backend && jukebox.bandDone && jukebox.duet && jukebox.wizard", timeout=60000)
    pg.evaluate("document.querySelector('#maction').click()")
    pg.wait_for_function('jukebox.running && jukebox.audio.now() > 0.7', timeout=40000)
    ev = pg.evaluate
    if case == 'end':   # a thumb still playing when the last bar ends does not skip the results
        ev("() => { jukebox.song.duration = -2 }")
        pg.wait_for_function('!jukebox.running', timeout=15000)
        ev("document.querySelector('#again').click()"); pg.wait_for_timeout(600)
        if ev("jukebox.running || jukebox.starting || document.querySelector('#results').hidden"): bad.append('a tap as the results appeared restarted the song')
        else:
            pg.wait_for_timeout(700)
            ev("document.querySelector('#again').click()")
            pg.wait_for_function('jukebox.running', timeout=15000)
    elif case == 'ask':   # well into a song, Restart and Quit in the pause menu want a second press
        for id in ('restart', 'quit2'):
            ev("() => { jukebox.audio.now = () => 40; document.querySelector('#pausebtn').click() }"); pg.wait_for_timeout(400)
            ev("window.__a = jukebox.audio")
            ev(f"document.querySelector('#{id}').click()"); pg.wait_for_timeout(900)
            if not ev('jukebox.running && jukebox.paused && jukebox.audio === __a'):
                bad.append(f'one tap on #{id} threw the song away'); break
            ev(f"document.querySelector('#{id}').click()"); pg.wait_for_timeout(900)
            if id == 'restart':
                if not ev('jukebox.running && jukebox.audio !== __a'): bad.append('the second tap did not restart'); break
                pg.wait_for_timeout(500)
            elif ev('jukebox.running'): bad.append('the second tap did not quit')
    else:   # Pause under the second finger while the first holds a fret
        s = c.new_cdp_session(pg)
        r = ev("(() => { const r = document.querySelector('#pausebtn').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2] })()")
        a = {'x': 422, 'y': 350, 'id': 1}; z = {'x': r[0], 'y': r[1], 'id': 2}
        s.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [a]}); pg.wait_for_timeout(300)
        s.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [a, z]}); pg.wait_for_timeout(120)
        s.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': [z]}); pg.wait_for_timeout(700)
        if not ev('jukebox.paused'): bad.append('Pause did nothing under a second finger')
        s.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    b.close()
print(('FAIL ' + '; '.join(bad)) if bad else 'ok   ' + case); sys.exit(1 if bad else 0)
