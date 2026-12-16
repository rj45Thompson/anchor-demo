# Juke Box Legend's third review, one case each: py -3 polish/week/checks/jukebox_review3.py wizard|repeat|duet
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
    b = p.chromium.launch(); c = b.new_context(viewport={'width': 1280, 'height': 640}, service_workers='block'); pg = c.new_page()
    c.route('**/*', lambda r: r.continue_() if r.request.url.startswith('http://127.0.0.1') else r.abort())
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/jukebox/?wizard=off')
    pg.wait_for_function("() => window.jukebox && jukebox.bundle && jukebox.backend && jukebox.bandDone && jukebox.duet && jukebox.wizard", timeout=60000)
    if case == 'wizard':   # keys pressed while the setup screen is up do not work the menu behind it
        i = pg.evaluate("() => { jukebox.wizard.open(); document.activeElement.blur(); return jukebox.menuIndex }")
        pg.keyboard.press('ArrowRight'); pg.wait_for_timeout(300)
        j = pg.evaluate('jukebox.menuIndex')
        if j != i: bad.append(f'ArrowRight behind the setup screen moved the menu {i} -> {j}')
        pg.evaluate(f"() => {{ jukebox.menuIndex = {i}; document.activeElement.blur() }}")
        pg.keyboard.press('Enter'); pg.wait_for_timeout(2500)
        if pg.evaluate('jukebox.running || !!jukebox.duetOpen'): bad.append('Enter behind the setup screen started a mode')
    elif case == 'repeat':   # holding Esc or P opens the pause menu once
        pg.evaluate("document.querySelector('#maction').click()")
        pg.wait_for_function('jukebox.running', timeout=30000); pg.wait_for_timeout(600)
        for code in ('Escape', 'KeyP'):
            pg.evaluate("c => window.dispatchEvent(new KeyboardEvent('keydown', {code: c, cancelable: true}))", code); pg.wait_for_timeout(400)
            if not pg.evaluate('jukebox.paused'): bad.append(f'{code} did not pause')
            pg.evaluate("c => window.dispatchEvent(new KeyboardEvent('keydown', {code: c, repeat: true, cancelable: true}))", code); pg.wait_for_timeout(400)
            if not pg.evaluate('jukebox.paused'): bad.append(f'holding {code} closed the pause menu again')
            pg.evaluate("document.querySelector('#resume').click()"); pg.wait_for_timeout(500)
            if pg.evaluate('jukebox.paused'): pg.evaluate("c => window.dispatchEvent(new KeyboardEvent('keydown', {code: c}))", code); pg.wait_for_timeout(400)
    elif case == 'duet':   # Play, then Duet Night while the stage is still loading: the song does not start over the duet
        pg.evaluate("() => { jukebox.bandDone = false; jukebox.bandReady = new Promise(r => window.__go = r); document.querySelector('#maction').click() }")
        pg.wait_for_timeout(500)
        pg.evaluate("() => { const b = [...document.querySelectorAll('button')].filter(b => /duet|sing/i.test(b.textContent)); jukebox.part = 'vocals'; }")
        pg.evaluate("() => { const m = document.querySelector('#maction'); for (let n = 0; n < 8; n++) { if (/sing|duet/i.test(m.textContent + document.querySelector('[aria-current=true]').textContent)) break; document.querySelector('#mnext').click() } m.click() }")
        pg.wait_for_timeout(800)
        if not pg.evaluate('!!jukebox.duetOpen'): bad.append('setup: Duet Night did not open')
        pg.evaluate('() => { jukebox.bandDone = true; __go() }'); pg.wait_for_timeout(2500)
        if pg.evaluate('jukebox.running'): bad.append('the song chosen first started on top of Duet Night (keys are dead there)')
    b.close()
print(('FAIL ' + '; '.join(bad)) if bad else 'ok   ' + case); sys.exit(1 if bad else 0)
