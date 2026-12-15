# Tidewall: walking the hero <-> aiming the guns (RJ 12-15 "hard to control between the guy walking and your cursor").
# Drives the real page with real mouse, keyboard and touch events. Fails on: a walk goal that wakes up after a trip to the guns, an aim that
# sits off the pointer as the camera moves, a pointer that stays live across pause / focus loss, and a missing mode badge.
import http.server, socketserver, threading, functools, pathlib, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[1]
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
ST = """(()=>{const g=__game,m=g.model,p=m.player(g.mouseSlot),c=g.controller;return {phase:m.phase,foot:m.onBeach&&p.heroAt!==null,
  hero:p.heroAt?[p.heroAt.x,p.heroAt.y]:null,ptr:g.pointerMode,cursor:(()=>{const q=c.cursor(g.mouseSlot);return [q.x,q.y]})(),dest:c._dest[g.mouseSlot]?1:0,arm:c._arm[g.mouseSlot]?1:0,
  badge:document.getElementById('modebadge')?[document.getElementById('modebadge').hidden,document.getElementById('modebadge').dataset.mode||'']:null}})()"""
PICK = "(([x,y])=>{const c=__game.renderer.pickCell(x,y);return c?[c.x,c.y]:null})"
fails = []
def check(name, ok, info=''):
    print(('ok   ' if ok else 'FAIL ') + name + (' ' + str(info) if info != '' else '')); 
    if not ok: fails.append(name)
def launch(p, **kw):
    b = p.chromium.launch(channel='chrome', args=['--enable-unsafe-webgpu', '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    pg = b.new_page(**kw)
    pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/tidewall/?seed=5'); pg.wait_for_function('window.__game', timeout=120000)
    return b, pg
def to_battle(pg):
    for k in ['Space'] * 4: pg.keyboard.press(k); pg.wait_for_timeout(700)
    for k in ['Space', 'KeyD', 'KeyD', 'Space', 'KeyW', 'KeyW', 'Space', 'KeyE']: pg.keyboard.press(k); pg.wait_for_timeout(400)
    for i in range(40):
        pg.wait_for_timeout(1000)
        if pg.evaluate(ST)['phase'] == 2: pg.wait_for_timeout(1500); return
        if i == 10: pg.keyboard.press('KeyE')
    raise SystemExit('never reached the battle')
with sync_playwright() as p:
    # --- desktop: mouse and keyboard
    b, pg = launch(p, viewport={'width': 1100, 'height': 650}); to_battle(pg)
    s = pg.evaluate(ST); check('guns: badge says guns', s['badge'] == [False, 'guns'], s['badge'])
    pg.mouse.move(700, 400); pg.wait_for_timeout(2500)
    s = pg.evaluate(ST); check('guns: the aim is the square under the pointer once the camera settles', s['cursor'] == pg.evaluate(PICK, [700, 400]), (s['cursor'], pg.evaluate(PICK, [700, 400])))
    pg.keyboard.press('Tab'); pg.wait_for_timeout(1200)
    s = pg.evaluate(ST); check('foot: badge says foot', s['foot'] and s['badge'] == [False, 'foot'], s['badge'])
    pg.mouse.click(640, 330); pg.wait_for_timeout(250); walking = pg.evaluate(ST)
    check('foot: a click sets a walk goal', walking['dest'] == 1, walking)
    pg.keyboard.press('Tab'); pg.wait_for_timeout(300)
    s = pg.evaluate(ST); check('guns: the walk goal and armed bomb are dropped', s['dest'] == 0 and s['arm'] == 0, s)
    pg.wait_for_timeout(1500); pg.keyboard.press('Tab'); pg.wait_for_timeout(300); h0 = pg.evaluate(ST)['hero']; pg.wait_for_timeout(1800); s = pg.evaluate(ST)
    check('foot again: the hero stays put (no walk to a square clicked before the switch)', s['hero'] == h0 and s['dest'] == 0, (h0, s['hero']))
    check('foot again: a resting mouse does not lead the hero (pointer lets go)', s['ptr'] is False, s['ptr'])
    pg.keyboard.press('Tab'); pg.wait_for_timeout(2500); s = pg.evaluate(ST)
    check('back on the guns: the aim is under the mouse that was aiming, without a move', s['ptr'] and s['cursor'] == pg.evaluate(PICK, [640, 330]), (s['cursor'], pg.evaluate(PICK, [640, 330])))
    pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
    check('pause: the pointer lets go of the aim', pg.evaluate(ST)['ptr'] is False)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(500); pg.mouse.move(500, 300); pg.wait_for_timeout(300)
    check('resumed and moved: the aim is back', pg.evaluate(ST)['ptr'] is True)
    pg.evaluate("window.dispatchEvent(new Event('blur'))"); pg.wait_for_timeout(300)
    check('focus lost: the pointer lets go', pg.evaluate(ST)['ptr'] is False)
    b.close()
    # --- phone: touch stick and buttons, a tap on the board
    b, pg = launch(p, viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True); to_battle(pg)
    y = pg.evaluate("(()=>{const r=document.querySelector('.tb-y').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
    pg.touchscreen.tap(*y); pg.wait_for_timeout(1000)
    s = pg.evaluate(ST); check('touch foot: badge says foot', s['foot'] and s['badge'] == [False, 'foot'], s['badge'])
    pg.touchscreen.tap(445, 150); pg.wait_for_timeout(250); w = pg.evaluate(ST)
    pg.touchscreen.tap(*y); pg.wait_for_timeout(500); g = pg.evaluate(ST)
    check('touch guns: no walk goal left behind', g['dest'] == 0 and g['arm'] == 0 and g['badge'] == [False, 'guns'], (w['dest'], g))
    pg.touchscreen.tap(*y); pg.wait_for_timeout(300); h0 = pg.evaluate(ST)['hero']; pg.wait_for_timeout(1800); s = pg.evaluate(ST)
    check('touch foot again: the hero stays put', s['hero'] == h0, (h0, s['hero']))
    b.close()
sys.exit(1 if fails else 0)
