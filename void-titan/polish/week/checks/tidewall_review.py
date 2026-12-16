# Tidewall review items, one per argument: close (a landscape phone can see a way out of SETTINGS), esc (Escape closes SETTINGS and
# CONTROLS & CREDITS), words (a touch phone is not told keyboard keys), hint (the first-match strip does not say its goal twice).
# SHOTS=dir also saves pictures at 844x390 and 412x800.
import http.server, socketserver, threading, functools, pathlib, sys, os
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
sys.stdout.reconfigure(encoding='utf8'); what = sys.argv[1]; SHOTS = os.environ.get('SHOTS'); bad = []
def ok(name, good, info=''):
    print(('ok   ' if good else 'FAIL ') + name + (' ' + str(info) if info != '' else ''))
    if not good: bad.append(name)
def shot(pg, t):
    if SHOTS:
        for w, h in ((844, 390), (412, 800)):
            pg.set_viewport_size({'width': w, 'height': h}); pg.wait_for_timeout(900); pg.screenshot(path=f'{SHOTS}/{what}-{t}-{w}.png')
        pg.set_viewport_size({'width': 844, 'height': 390}); pg.wait_for_timeout(900)
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--enable-unsafe-webgpu', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    touch = what != 'esc'
    pg = b.new_page(viewport={'width': 844, 'height': 390}, has_touch=touch, is_mobile=touch)
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/tidewall/?seed=5'); pg.wait_for_function('window.__game', timeout=120000); pg.wait_for_timeout(9000)
    def click(sel): pg.evaluate("s=>document.querySelector(s).click()", sel); pg.wait_for_timeout(1500)
    if what == 'close':
        click('[data-settings]'); shot(pg, 'settings')
        r = pg.evaluate("(()=>{const e=document.querySelector('.settings .iclose');if(!e)return null;const r=e.getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()")
        ok('a CLOSE is on screen without scrolling', r and r[1] > 0 and r[1] + r[3] <= 390, r)
        if r:
            pg.touchscreen.tap(r[0] + r[2] / 2, r[1] + r[3] / 2); pg.wait_for_timeout(1500)
            ok('tapping it closes settings', not pg.evaluate('__game.menu.settingsOpen'))
    elif what == 'esc':
        click('[data-settings]'); ok('settings opened', pg.evaluate('__game.menu.settingsOpen'))
        pg.keyboard.press('Escape'); pg.wait_for_timeout(1500)
        ok('Escape closes settings', not pg.evaluate('__game.menu.settingsOpen'))
        pg.evaluate('__game.menu.closeSettings()'); pg.wait_for_timeout(800)
        click('[data-info]'); ok('controls opened', pg.evaluate('__game.menu.infoOpen'))
        pg.keyboard.press('Escape'); pg.wait_for_timeout(1500)
        ok('Escape closes controls & credits', not pg.evaluate('__game.menu.infoOpen'))
    elif what == 'words':
        click('[data-info]'); shot(pg, 'controls')
        t = pg.evaluate("document.querySelector('.ipage').innerText")
        ok('the controls page on a phone names no keyboard keys', not any(w in t for w in ('WASD', 'Numpad', 'Backspace', 'Shift')), t[:120])
        ok('the controls page on a phone starts with touch', t.startswith('Touch:'), t[:60])
        pg.evaluate('__game.menu.closeInfo()'); pg.wait_for_timeout(800)
        pg.touchscreen.tap(422, 215); pg.wait_for_timeout(2500)
        pg.evaluate("document.querySelector('[data-controls=local]')?.click()"); pg.wait_for_timeout(1200); shot(pg, 'join')
        f = pg.evaluate("document.querySelector('#ui .foot')?.innerText || ''")
        ok('the join screen is up', 'CONTROLS' in f, f[:80])
        ok('the join screen on a phone does not say "C switches"', 'C switches' not in f, f[-100:])
    elif what == 'hint':
        out = pg.evaluate("""async()=>{const {HintStrip}=await import('/tidewall/app/overlay.js');const out={};
          for (const [ph,g] of [['Claim','Pick a castle'],['Battle','Fire a shot']]) {const h=new HintStrip(document.body);h.set(ph,true,false,()=>'',[{id:'a',say:g,done:false}]);out[ph]=h.el.textContent;h.el.remove();}
          return out}""")
        ok('the claim strip says "Pick a castle" once', out['Claim'].count('Pick a castle') == 1, out['Claim'])
        ok('a goal with its own words still shows', 'Fire a shot' in out['Battle'], out['Battle'])
        if SHOTS:
            pg.touchscreen.tap(422, 215); pg.wait_for_timeout(2500)
            for i in range(14):
                if pg.evaluate('__game.menu.screen===1||__game.demo===false'): break
                pg.keyboard.press('Space'); pg.wait_for_timeout(1500)
            pg.wait_for_timeout(4000); shot(pg, 'claim')
    b.close()
sys.exit(1 if bad else 0)
