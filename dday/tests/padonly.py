"""The faults of the 12-25 code review, each one played: a controller and no mouse, storage shut, two gunners again, the shot at the end, the film twice, the bomber on the title.
py -3 dday/tests/padonly.py   (needs a turn)"""
import functools, http.server, pathlib, sys, threading
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]; bad = []
class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT))); threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{server.server_address[1]}/dday/'
def check(ok, what):
    print('ok  ' if ok else 'FAIL', what, flush=True)
    if not ok: bad.append(what)
# a controller, and a browser that gives the mouse away only on a click: nobody clicks here (evaluate() counts as a click, so the lock is refused by hand)
PAD = '''window.__pad = {connected: true, axes: [0,0,0,0], buttons: Array.from({length: 17}, () => ({pressed: false, value: 0}))};
navigator.getGamepads = () => [window.__pad]; Element.prototype.requestPointerLock = () => Promise.reject(new DOMException('no click', 'NotAllowedError'));'''
SHUT = "for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, {configurable: true, get() { throw new DOMException('Access is denied for this document.', 'SecurityError'); }});"
def tap(g, i, ms=120):
    g.evaluate(f'__pad.buttons[{i}].pressed = true'); g.wait_for_timeout(ms); g.evaluate(f'__pad.buttons[{i}].pressed = false'); g.wait_for_timeout(120)
mode = lambda g: g.evaluate('__dday.S.mode')
def until(g, js, ms=20000):
    try: g.wait_for_function(js, timeout=ms); return True
    except Exception: return False
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'])
    def page(init, query='', adult=True):
        c = b.new_context(viewport={'width': 1280, 'height': 720}); c.add_init_script(("localStorage['dday-18'] = '1';" if adult else '') + init); g = c.new_page(); g.errs = []; g.on('pageerror', lambda e: g.errs.append(str(e)))
        g.goto(BASE + query); return g
    ready = lambda g: until(g, 'window.__dday && document.body.dataset.mode === "title"', 120000)

    # 1: a whole first visit on the controller
    g = page(PAD); check(ready(g), 'controller only: the title comes up'); g.wait_for_timeout(600)
    tap(g, 0); check(mode(g) == 'clip', 'controller only: A starts the newsreel'); g.wait_for_timeout(700)
    tap(g, 0); check(until(g, '["play", "cine"].includes(__dday.S.mode)'), 'controller only: A again starts the run'); g.wait_for_timeout(1500)
    check(mode(g) in ('play', 'cine'), f'controller only: the run is not paused after the newsreel (mode {mode(g)})')
    if mode(g) == 'pause': tap(g, 0)
    until(g, '__dday.S.mode !== "cine"', 30000); g.wait_for_timeout(900)
    check(mode(g) == 'play', f'controller only: nor after the flyover (mode {mode(g)})')
    if mode(g) == 'pause': tap(g, 0)
    for n in range(3):
        was = g.evaluate('__dday.S.station'); tap(g, 5, 500); until(g, f'__dday.S.station !== "{was}"', 8000); until(g, '__dday.S.mode !== "cine"', 15000); g.wait_for_timeout(1000)
        check(mode(g) == 'play' and g.evaluate('__dday.S.station') != was, f'controller only: gun change {n + 1}, {was} to {g.evaluate("__dday.S.station")}, one second later the mode is {mode(g)}')
        if mode(g) == 'pause': tap(g, 0); g.wait_for_timeout(300)
    tap(g, 9); check(mode(g) == 'pause', 'controller only: Start still pauses'); tap(g, 9); check(mode(g) == 'play', 'controller only: and goes on')

    # 2: "Die, traitor": the shot is heard, and A is TRY AGAIN
    until(g, '__dday.sound.running', 5000); g.evaluate('__t = [__dday.sound.stats.gun, __dday.sound.stats.boom]; __dday.traitor.kill()'); g.wait_for_timeout(500)
    tap(g, 0); check(mode(g) == 'traitor', 'the end by your own crew: A does nothing before the button is there'); g.wait_for_timeout(1300)
    check(g.evaluate('__dday.sound.stats.gun > __t[0] && __dday.sound.stats.boom > __t[1]'), 'the end by your own crew: the shot is heard'); g.wait_for_timeout(1800)
    check(not g.evaluate('__dday.sound.running'), 'the end by your own crew: and then it is quiet')
    tap(g, 0); check(until(g, '["play", "cine"].includes(__dday.S.mode)', 5000), f'the end by your own crew: A tries again (mode {mode(g)})'); g.wait_for_timeout(900)
    check(not g.locator('#traitor').count(), 'the end by your own crew: its screen is gone')

    # 3: the end of the real mission
    g.evaluate('__dday.mission.again()'); until(g, '__dday.mission.on && __dday.S.mode === "play"'); g.wait_for_timeout(500); g.evaluate('__dday.battle.phase = "lost"; __dday.battle.phaseT = 60')
    if not until(g, 'document.querySelector("#after").classList.contains("on")', 20000): check(False, 'the real mission: its end screen came up')
    g.wait_for_timeout(400); tap(g, 0); check(g.evaluate('document.querySelector("#story").classList.contains("on") && !document.querySelector("#after").classList.contains("on")'), 'the real mission: A turns to the true story'); g.wait_for_timeout(300); tap(g, 0); check(until(g, '["play", "cine"].includes(__dday.S.mode)', 5000), 'the real mission: A again flies it again'); check(g.errs == [], f'controller only: no errors {g.errs}'); g.context.close()

    # 4: a mouse player whose lock is refused still gets the standing-by card, also with a controller lying on the desk
    g = page(PAD, '?noclip'); ready(g); g.click('#go'); until(g, '__dday.S.mode === "play"', 30000); g.wait_for_timeout(1500); g.evaluate('__dday.S.mode === "play" && __dday.moveTo("tail")'); until(g, '__dday.S.station === "tail"', 8000); until(g, '__dday.S.mode !== "cine"', 15000); g.wait_for_timeout(1000)
    check(mode(g) == 'pause', f'a mouse player without the mouse held still waits on the standing-by card (mode {mode(g)})')
    # 5: END THE RUN while she is going down
    g.evaluate('__dday.start(); __dday.battle.phase = "lost"; __dday.battle.phaseT = 0'); g.wait_for_timeout(2500); g.evaluate('__dday.pause()'); g.wait_for_timeout(200); low = g.evaluate('__dday.battle.phase + " " + Math.round(__dday.camera.position.length())'); g.click('#quit'); g.wait_for_timeout(300)
    check(mode(g) == 'title' and g.evaluate('__dday.battle.phase') == 'run', f'END THE RUN while she is going down ({low}): the title has a whole bomber again (battle {g.evaluate("__dday.battle.phase")})'); g.context.close()

    # 6: the newsreel plays once in one sitting
    g = page(''); ready(g); g.click('#go'); check(mode(g) == 'clip', 'first START: the newsreel'); g.wait_for_timeout(900); g.keyboard.press('Enter'); until(g, '__dday.S.mode === "play"'); g.evaluate('__dday.pause()'); g.click('#quit'); g.wait_for_timeout(300); g.click('#go'); g.wait_for_timeout(200)
    check(mode(g) in ('play', 'cine'), f'second START in the same sitting: straight to the guns (mode {mode(g)})'); g.context.close()

    # 7: storage shut by the browser
    g = page(SHUT, adult=False); g.click('#ageYes'); ok = ready(g); check(ok, 'site storage shut: the game starts (' + g.evaluate('document.querySelector("#pcWhy")?.textContent || ""')[:120] + ')')
    if ok:
        g.click('#go'); g.wait_for_timeout(900); g.keyboard.press('Enter'); check(until(g, '__dday.S.mode === "play"', 30000), 'site storage shut: and a run can be flown')
        g.evaluate('__dday.pause()'); g.evaluate('for (const q of ["#mutePause", "#volume", "#quit"]) document.querySelector(q).click()'); g.wait_for_timeout(200); g.click('#go'); g.wait_for_timeout(200); check(mode(g) != 'clip', 'site storage shut: the newsreel still plays only once')
    check(g.errs == [], f'site storage shut: no errors {g.errs}'); g.context.close()

    # 8: two gunners, again after ending in the ball
    g = page('''window.__pads = new Map([0, 1].map(i => [i, {connected: true, axes: [0,0,0,0], buttons: Array.from({length: 17}, () => ({pressed: false}))}]));
      window.__ddayPhonePad = {start: async (o) => ({pads: __pads, code: 'ABCD', drawQR() {}, close() {}})};''', '?noclip&nocine'); ready(g); g.click('#two'); until(g, '!document.querySelector("#coopGo").disabled || document.querySelector("#roomCode").textContent === "ABCD"'); g.evaluate('document.querySelector("#coopGo").disabled = false'); g.click('#coopGo'); until(g, '__dday.coop.on')
    g.evaluate('__dday.coop.swap(__dday.coop.gunners[0]); __dday.coop.start()'); az = g.evaluate('__dday.coop.gunners.map(x => [x.id, Math.round(x.aim.az * 57.3)])')
    check(az[0][0] == 'top' and abs(az[0][1]) < 5, f'two gunners, again after ending in the ball: the top gunner looks ahead {az}'); g.context.close(); b.close()
print('PADONLY', 'FAILED ' + str(len(bad)) if bad else 'all ok'); sys.exit(1 if bad else 0)
