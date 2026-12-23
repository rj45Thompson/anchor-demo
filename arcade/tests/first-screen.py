# The hall's first screen (12-22), with real touches: a visitor arrives before the featured cabinet, whole and large, nothing over it, with
# PLAY under the thumb; two taps start a round; a tap in the middle does the same; no door or prop ever stands between the camera and the
# player; MORE GAMES, the Lobby Master and MENU open; the bar speaks of other players only when they are there.
#   py -3 arcade/tests/first-screen.py [screenshot-folder]
import functools, http.server, json, pathlib, socketserver, sys, threading, time
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[2]
SHOTS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, *a): pass
srv = S(('127.0.0.1', 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_address[1]}/'
bad = []
def ok(c, m):
    print(('ok   ' if c else 'FAIL ') + m, flush=True)
    if not c: bad.append(m)

# the featured cabinet's box on the screen (its width taken from its height, places.js WIDTH), and the player's
def inner(b):   # the projected box is loose at the sides (perspective); the cabinet's art is the middle 80% of it
    d = (b['r'] - b['l']) * 0.1
    return {'l': b['l'] + d, 'r': b['r'] - d, 't': b['t'], 'b': b['b']}


BOX = """async()=>{const P=await import('../arcade/places.js'),L=__arcade.lobby,cam=__arcade.view.showcase.camera,V=__arcade.view.showcase.THREE.Vector3,s=P.PLACED.find(s=>s.cab.id===P.FEATURED_ID);
  cam.updateMatrixWorld();const at=(x,y,z)=>{const p=new V(x+L.ORG[0],y,z+L.ORG[2]).project(cam);return [(p.x+1)/2*innerWidth,(1-p.y)/2*innerHeight]};
  const w=s.h*P.WIDTH/2,a=at(s.x-w,s.h+.24,s.z),b=at(s.x+w,.24,s.z),m=L.me,f=at(m.x,0,m.z),h=at(m.x,1.9,m.z);return {l:a[0],t:a[1],r:b[0],b:b[1],feet:f,head:h,W:innerWidth,H:innerHeight}}"""
OVER = """(b)=>{const out=[];for(const e of document.querySelectorAll('#lobby .lp,#lobby button,#greeter button,#grPanel,#grSay,#lStick,#fsPrompt,#fsHint')){const r=e.getBoundingClientRect();if(!r.width||getComputedStyle(e).visibility==='hidden')continue;
  if(r.left<b.r&&r.right>b.l&&r.top<b.b&&r.bottom>b.t)out.push(e.id||e.className)}return out}"""
HID = """async()=>{const P=await import('../arcade/places.js'),{between}=await import('../arcade/clearview.js'),L=__arcade.lobby,c=__arcade.view.showcase.camera.position,m=L.me,cam={x:c.x-L.ORG[0],y:c.y-L.ORG[1],z:c.z-L.ORG[2]};
  return {x:m.x,z:m.z,near:__arcade.near,solid:P.DOORS.filter(D=>between({x:D.x,z:D.z,half:.4,h:D.h},m,cam)&&L.hall.clear.k(D)>.35).map(D=>D.cab.id),faded:P.DOORS.filter(D=>L.hall.clear.k(D)<.35).map(D=>D.cab.id)}}"""

with sync_playwright() as p:
    br = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    def visit(w, h, touch, path='arcade/'):
        c = br.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch); pg = c.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
        return c, pg, errs
    def hall(pg, path='arcade/'):
        pg.goto(BASE + path); pg.wait_for_function('window.__arcade&&__arcade.timing.ms!==null&&!document.querySelector("#load")', timeout=90000)
    def shot(pg, n):
        if SHOTS: pg.screenshot(path=str(SHOTS / (n + '.png')))
    def tap(pg, sel):
        r = pg.locator(sel).first.bounding_box(); pg.touchscreen.tap(r['x'] + r['width'] / 2, r['y'] + r['height'] / 2)
    def running(pg, n=2):   # from the game's page: its own PLAY is the second tap
        pg.wait_for_url('**/play.html?*g=popstack*', timeout=15000)
        f = pg.frame_locator('#arcGame iframe'); b = f.locator('#menu button').filter(has_text='PLAY').first; b.wait_for(state='visible', timeout=30000); pg.wait_for_timeout(300)
        r = b.bounding_box(); pg.touchscreen.tap(r['x'] + r['width'] / 2, r['y'] + r['height'] / 2)
        f.locator('#pause').wait_for(state='visible', timeout=30000)

    for w, h, touch in ((390, 844, True), (844, 390, True), (1280, 720, False)):
        t = f'{w}x{h}'; c, pg, errs = visit(w, h, touch)
        try:
            t0 = time.time(); hall(pg); ready = time.time() - t0; pg.wait_for_timeout(2600)
            b = pg.evaluate(BOX); shot(pg, f'first-{t}')
            tall = (b['b'] - b['t']) / h
            ok(b['l'] >= 0 and b['r'] <= w and b['t'] >= 0 and b['b'] < h * (0.7 if h > w else 0.86) and tall > 0.4, f'{t}: the featured cabinet is whole and {tall:.0%} of the screen tall')
            ok(b['head'][1] > b['t'] and b['feet'][1] < h and 0 < b['feet'][0] < w, f'{t}: the player stands beside it (12-23: the cabinet stays free), on the screen')
            over = pg.evaluate(OVER, inner(b)); ok(not over, f'{t}: nothing lies over the cabinet {over or ""} box {b["l"]:.0f}-{b["r"]:.0f} x {b["t"]:.0f}-{b["b"]:.0f}')
            ok('PLAY POP STACK' in ' '.join(pg.inner_text('#hubAct').split()) and pg.is_visible('#hubGames') and pg.inner_text('#hubGames') == 'MORE GAMES', f'{t}: PLAY POP STACK and MORE GAMES')
            ok('OFFLINE' not in pg.inner_text('#lobby') and not pg.locator('#fsPrompt').count(), f'{t}: no OFFLINE, no full-screen words')
            ok(not pg.evaluate(HID)['solid'], f'{t}: no door before the player')
            if touch:
                P, G = pg.locator('#hubAct').bounding_box(), pg.locator('#hubGames').bounding_box()
                ok(P['width'] * P['height'] > 2 * G['width'] * G['height'] and min(G['height'], G['width']) >= 44 and P['y'] > h * 0.5, f'{t}: PLAY is the big one, in thumb reach ({P["width"]:.0f}x{P["height"]:.0f} against {G["width"]:.0f}x{G["height"]:.0f})')
                # MORE GAMES, MENU, the Lobby Master
                tap(pg, '#hubGames'); pg.wait_for_timeout(300); ok(pg.is_visible('#amList [data-cab=popstack]') and pg.is_visible('#arcMenu.games'), f'{t}: MORE GAMES opens the list'); shot(pg, f'games-{t}')
                tap(pg, '#amResume'); pg.wait_for_timeout(300); tap(pg, '#hubMenu'); pg.wait_for_timeout(300)
                ok(pg.is_visible('#amFull button') and pg.is_visible('#amNet') and 'on your own' in pg.inner_text('#amNet'), f'{t}: MENU has FULL SCREEN and says how the shared room stands'); shot(pg, f'menu-{t}')
                pg.locator('#amResume').tap(); pg.wait_for_timeout(300); tap(pg, '#grTab'); pg.wait_for_timeout(300)
                ok(pg.is_visible('#grPanel') and pg.locator('#grBody button').all_inner_texts()[:2] == ['PICK ME A GAME', 'SEND A COMMENT'], f'{t}: the Lobby Master opens with PICK ME A GAME and SEND A COMMENT'); shot(pg, f'greeter-{t}')
                tap(pg, '#grX'); pg.wait_for_timeout(300)
                # two taps to a round, by the plate; back; then by the middle of the screen
                t1 = time.time(); tap(pg, '#hubAct'); running(pg); ok(True, f'{t}: PLAY, then the game\'s PLAY: a round runs {time.time() - t1:.1f} s after the first tap (the hall stood after {ready:.1f} s)')
                pg.wait_for_timeout(1500); shot(pg, f'round-{t}')
                pg.go_back(); pg.wait_for_function('window.__arcade&&__arcade.timing.ms!==null', timeout=60000); pg.wait_for_timeout(1500)
                ok('/arcade/' in pg.url and pg.evaluate('__arcade.near') == 'popstack', f'{t}: Back stands before the featured cabinet again ({pg.url[-40:]})')
                pg.touchscreen.tap(w / 2, h / 2); running(pg); ok(True, f'{t}: a tap in the middle of the screen, then PLAY: a round runs')
            else:
                pg.mouse.click(w / 2, h / 2); pg.wait_for_selector('#arcGame iframe', state='attached', timeout=8000); ok('puzzle/panel' in pg.get_attribute('#arcGame iframe', 'src'), f'{t}: a click in the middle plays it')
        except Exception as e: ok(False, f'{t}: {str(e).splitlines()[0][:300]}')
        ok(not errs, f'{t}: no page errors {errs[:2]}'); c.close()

    # the walk with the stick, back through the puzzle doorway: the frame is never solid while it is between the camera and the player
    for w, h in ((390, 844), (844, 390)):
        t = f'{w}x{h}'; c, pg, errs = visit(w, h, True); cdp = c.new_cdp_session(pg)
        try:
            hall(pg); pg.wait_for_timeout(2500); r = pg.locator('#lStick').bounding_box(); x, y = r['x'] + r['width'] / 2, r['y'] + r['height'] / 2
            touch = lambda k, pts: cdp.send('Input.dispatchTouchEvent', {'type': k, 'touchPoints': [{'x': a, 'y': b} for a, b in pts]})
            touch('touchStart', [(x, y)]); touch('touchMove', [(x, y + 34)]); seen, solid, fade = [], [], set()
            for i in range(60):
                s = pg.evaluate(HID); seen.append(s['z']); solid += s['solid']; fade |= set(s['faded'])
                if i % 4 == 0: shot(pg, f'walk-{t}-{i:02d}')
                if s['near'] == 'puzzleroom' and s['z'] > 6: break
                pg.wait_for_timeout(60)
            touch('touchEnd', [])
            ok(seen[-1] - seen[0] > 6, f'{t}: the stick walks to the doorway ({seen[0]:.1f} -> {seen[-1]:.1f})')
            ok(len(solid) <= 1 and 'puzzleroom' in fade, f'{t}: the doorway fades out of the way (solid in between: {len(solid)} looks)')
            pg.wait_for_timeout(700); shot(pg, f'walk-{t}-door'); ok('PUZZLE ROOM' in pg.inner_text('#hubAct'), f'{t}: at the doorway the plate says ENTER PUZZLE ROOM')
            tap(pg, '#hubAct'); pg.wait_for_url('**/puzzle/**', timeout=15000); ok(True, f'{t}: and goes through')
        except Exception as e: ok(False, f'{t} walk: {str(e).splitlines()[0][:300]}')
        ok(not errs, f'{t} walk: no page errors {errs[:2]}'); c.close()

    # the shared room, answered by a stand-in here: alone nothing is said, with others the bar counts them, a lost link says nothing alarming
    c, pg, errs = visit(390, 844, True); room = {'ws': None}
    def lobby(ws):
        room['ws'] = ws
        def msg(m):
            if json.loads(m)['t'] == 'hello': ws.send(json.dumps({'t': 'lwelcome', 'id': 1})); ws.send(json.dumps({'t': 'state', 'p': [[1, 'Me', 0, 0, -3.3, 3.14, 0, 1]], 'pt': [[1, 1, [1], None]]}))
        ws.on_message(msg)
    try:
        pg.route_web_socket('ws://127.0.0.1:9/**', lobby); hall(pg, 'arcade/?server=ws://127.0.0.1:9'); pg.wait_for_function("__arcade.net==='online'", timeout=20000); pg.wait_for_timeout(2500); shot(pg, 'online-alone')
        ok(not pg.is_visible('#hubChip') and not pg.is_visible('#lChat') and not pg.is_visible('#lNote:not(:empty)'), 'online and alone: no badge, no chat, no note')
        b = pg.evaluate(BOX); over = pg.evaluate(OVER, inner(b)); ok(not over, f'online and alone: nothing lies over the cabinet {over or ""}')
        room['ws'].send(json.dumps({'t': 'state', 'p': [[1, 'Me', 0, 0, -3.3, 3.14, 0, 1], [2, 'Bea', 1, 2, -2, 3, 0, 2], [3, 'Cy', 2, -2, -2, 3, 0, 3]], 'pt': [[1, 1, [1], None], [2, 2, [2], None], [3, 3, [3], None]]})); pg.wait_for_timeout(1500); shot(pg, 'online-others')
        ok(pg.inner_text('#hubChip') == '2 OTHERS HERE' and pg.is_visible('#lChat'), f'two others: the bar says {pg.inner_text("#hubChip")!r} and the chat is there')
        room['ws'].close(); pg.wait_for_timeout(1200); ok(not pg.is_visible('#hubChip') and 'OFFLINE' not in pg.inner_text('#lobby').upper(), 'a lost link: the badge goes, no OFFLINE')
    except Exception as e: ok(False, f'shared room: {str(e).splitlines()[0][:300]}')
    ok(not errs, f'shared room: no page errors {errs[:2]}'); c.close(); br.close()
print(f'FAIL first screen ({len(bad)})' if bad else 'ok   first screen: every check'); sys.exit(1 if bad else 0)
