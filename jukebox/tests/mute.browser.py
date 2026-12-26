# Sound on/off in the Options and the pause dialog: same localStorage setting as the other games, output gain 0 while muted, a 44 px target, survives a reload.
#   py -3 jukebox/tests/mute.browser.py      (browser turn)
import functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.webp': 'image/webp', '.glb': 'model/gltf-binary'}
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
res = []; chk = lambda n, ok, d='': (res.append(ok), print(('ok   ' if ok else 'FAIL ') + n, d))
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 844, 'height': 390}, has_touch=True); pg = ctx.new_page(); url = f'http://127.0.0.1:{srv.server_address[1]}/jukebox/?backend=gl&stage=keep&wizard=off'
    pg.goto(url); pg.wait_for_function('window.jukebox && window.jukebox.bundle && window.jukebox.backend', timeout=90000)
    pg.evaluate('document.body.classList.add("optsopen")')
    chk('sound button in the options says on', pg.text_content('#soundbtn') == 'Sound: on')
    h = pg.evaluate('document.getElementById("soundbtn").getBoundingClientRect().height'); chk('options button is 44 px or more', h >= 43.5, str(h))
    pg.click('#soundbtn')
    chk('the shared setting is written', pg.evaluate('localStorage.getItem("au.muted")') == '1')
    chk('it says off', pg.text_content('#soundbtn') == 'Sound: off')
    pg.keyboard.press('KeyK'); pg.wait_for_function('!document.getElementById("play").disabled', timeout=20000); pg.evaluate('document.getElementById("play").click()')
    pg.wait_for_function('window.jukebox.running === true', timeout=30000); pg.wait_for_timeout(1500)
    t0 = pg.evaluate('window.jukebox.audio.now()'); pg.wait_for_timeout(500)
    # the page level (x0.47, ours) times the shared mute gain after it (audio/mute.js, 0 or 1)
    g = pg.evaluate('(() => { const c = window.jukebox.audio.context; const mine = c.destination.gain ? c.destination.gain.value : 1; const shared = c.__auOut ? c.__auOut.gain.value : 1; return mine * shared; })()')
    chk('the song output is silenced (gain 0) and the song clock runs', g == 0 and pg.evaluate('window.jukebox.audio.now()') > t0, str(g))
    pg.evaluate('document.getElementById("pausebtn").click()'); pg.wait_for_timeout(300)
    chk('pause dialog has the sound button, off', pg.text_content('#soundpause') == 'Sound: off')
    h2 = pg.evaluate('document.getElementById("soundpause").getBoundingClientRect().height'); chk('pause button is 44 px or more', h2 >= 43.5, str(h2))
    pg.click('#soundpause')
    chk('unmuting from the pause dialog writes 0 and restores the output', pg.evaluate('localStorage.getItem("au.muted")') == '0' and pg.evaluate('(() => { const c = window.jukebox.audio.context; const mine = c.destination.gain ? c.destination.gain.value : 1; const shared = c.__auOut ? c.__auOut.gain.value : 1; return mine * shared; })()') > 0.3)
    pg.click('#soundpause'); pg.reload(); pg.wait_for_function('window.jukebox && window.jukebox.bundle', timeout=90000)
    pg.evaluate('document.body.classList.add("optsopen")'); chk('muted stays muted after a reload', pg.text_content('#soundbtn') == 'Sound: off')
    b.close()
print(f'mute: {len(res)} checks, {res.count(False)} failed.'); sys.exit(1 if False in res else 0)
