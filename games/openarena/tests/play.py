"""Plays whole matches in a real Chrome, and looks at the page round them. A small robot plays: keys and the engine's turn on a PC, three real fingers on a phone.
  python tests/play.py <folder for the stills> [pc|phone|upright|page] [oa_rpg3dm2|wrackdm17|ps9ctf]      (from the site's root; needs playwright and Chrome)"""
import functools, http.server, os, socketserver, sys, threading, time
from playwright.sync_api import sync_playwright
OUT = sys.argv[1].rstrip('/') + '/'; WHAT = sys.argv[2:] or ['page', 'pc', 'phone', 'upright']; ARENAS = [m for m in ('oa_rpg3dm2', 'wrackdm17', 'ps9ctf') if m in WHAT] or ['oa_rpg3dm2', 'wrackdm17', 'ps9ctf']; os.makedirs(OUT, exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
class S(socketserver.ThreadingTCPServer): daemon_threads = True
srv = S(('127.0.0.1', 0), functools.partial(H, directory=os.getcwd())); threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_address[1]}/games/openarena/'
bad = []
def check(ok, what):
    print('ok  ' if ok else 'BAD ', what, flush=True)
    if not ok: bad.append(what)
# what a player sees: himself and the nearest living fighter the engine shows him
SEE = """(()=>{const p=quake3.peek().cl.snap.ps;let b=null,bd=1e9;for(const o of __arena.foes()){const d=Math.hypot(o[0]-p.origin[0],o[1]-p.origin[1],o[2]-p.origin[2]);if(d<bd){bd=d;b=o}}
let a=0,q=0;if(b){const dx=b[0]-p.origin[0],dy=b[1]-p.origin[1];a=((Math.atan2(dy,dx)*57.2958-p.viewangles[1]+540)%360+360)%360-180;q=-Math.atan2(b[2]-p.origin[2]-8,Math.hypot(dx,dy))*57.2958-p.viewangles[0]}
let w=null,c=null;if(__arena.state().map==='ps9ctf'&&p.pm_type!==5&&p.persistant[3]===1){const f=__arena.flags();c={say:f.say[0],score:f.score,carry:f.carry};let i=1;while(i<f.way.length-1&&Math.hypot(f.way[i][0]-p.origin[0],f.way[i][1]-p.origin[1])<70)i++;const q=f.way[i]||f.to;w=((Math.atan2(q[1]-p.origin[1],q[0]-p.origin[0])*57.2958-p.viewangles[1]+540)%360+360)%360-180}
return {w,c,pm:p.pm_type,o:[...p.origin],pitch:p.viewangles[0],foe:!!b,d:bd,a,q,gun:p.weapon,hp:p.stats[0],kills:p.persistant[0]}})()"""
FRAME = "new Promise(r=>{const f=[];let l=performance.now();(function g(){const q=performance.now();f.push(q-l);l=q;if(f.length<240)requestAnimationFrame(g);else{f.sort((a,b)=>a-b);r({mid:f[120],p95:f[228],max:f[239]})}})()})"
def page(b, w, h, phone=False):
    c = b.new_context(viewport={'width': w, 'height': h}, has_touch=phone, is_mobile=phone, device_scale_factor=3 if phone else 1); pg = c.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e))); pg.on('console', lambda m: pg.errs.append(m.text) if m.type == 'error' else None)
    pg.on('response', lambda r: pg.errs.append(f'{r.status} {r.url}') if r.status >= 400 else None)
    pg.goto(BASE); pg.wait_for_selector('#start'); return pg
def begin(pg, arena, phone=False):
    t = time.time(); hit = (lambda s: pg.tap(s)) if phone else (lambda s: pg.click(s))
    hit(f'[data-map={arena}]'); hit('[data-skill="1"]'); hit('#start'); pg.wait_for_function('__arena.state().playing', timeout=90000); return time.time() - t
clampv = lambda v, m: max(-m, min(m, v))
def match(pg, tag, hands, limit=780):
    said = set(); carried = 0; t = time.time(); shots = 0; last = [0, 0, 0]; still = 0; n = 0; side = 1; frame = None
    while time.time() - t < limit:
        s = pg.evaluate(SEE); n += 1
        if s['pm'] == 5: break
        if s['pm'] == 3: hands(None, 0, 0, n % 6 < 3, False, True); time.sleep(.06); continue
        moved = abs(s['o'][0] - last[0]) + abs(s['o'][1] - last[1]); last = s['o']; still = still + 1 if moved < 6 else 0
        if n % 14 == 0: side = -side
        if s['foe']: go = 'b' if s['d'] < 180 else 'f'; ways = go + ('r' if side > 0 else 'l'); a, q = s['a'], s['q']
        else: ways = 'f'; a, q = (110 if still > 5 else 0), -s['pitch']
        if s['w'] is not None:   # two teams: go where the gold arrows lead, and shoot on the way
            if s['c']['say'] not in said: said.add(s['c']['say']); print('     ', round(time.time() - t), s['c'], flush=True); pg.screenshot(path=f'{OUT}{tag}-say{len(said)}.png')
            carried += s['c']['carry']; w = s['w']; ways = ('f' if abs(w) < 67 else 'b' if abs(w) > 113 else '') + ('l' if 22 < w < 158 else 'r' if -158 < w < -22 else '')
            if not s['foe'] or s['d'] > 1100: s['foe'] = False; a, q = w, -s['pitch']; ways = 'f' if abs(w) < 70 else ''
        hands(ways, clampv(a, 60) * .6, clampv(q, 30) * .5, s['foe'] and abs(s['a']) < 14, still > 3 or (s['foe'] and n % 24 < 2), False)
        if s['foe'] and s['d'] < 700 and abs(s['a']) < 12 and shots < 4 and time.time() - t > 8 + shots * 12: pg.screenshot(path=f'{OUT}{tag}-play{shots}.png'); shots += 1
        if n == 200: frame = pg.evaluate(FRAME)
        time.sleep(.045)
    hands('', 0, 0, False, False, False); used = time.time() - t; s = pg.evaluate(SEE)
    check(s['pm'] == 5, f'{tag}: a whole match, {used:.0f} s, to the score table; my kills {s["kills"]}; frame ms {frame}' + (f'; {pg.evaluate("__arena.flags().score")}, flag in hand {carried} looks' if said else ''))
    time.sleep(2.5); check(pg.is_visible('#again'), f'{tag}: the end panel: {pg.inner_text("#overHead")}'); pg.screenshot(path=f'{OUT}{tag}-end.png')
def pc_hands(pg):
    down = set(); keys = {'f': 'w', 'b': 's', 'l': 'a', 'r': 'd'}; gun = [False]
    def hands(ways, left, dn, fire, jump, dead):
        want = {keys[w] for w in (ways or '')} | ({'Space'} if jump else set())
        for k in down - want: pg.keyboard.up(k)
        for k in want - down: pg.keyboard.down(k)
        down.clear(); down.update(want)
        if left or dn: pg.evaluate('([x,y])=>quake3.look(x,y)', [-left / .088, dn / .088])
        if fire != gun[0]: (pg.mouse.down if fire else pg.mouse.up)(); gun[0] = fire
    return hands
def phone_hands(pg):
    cdp = pg.context.new_cdp_session(pg); mid = lambda s: (lambda b: (b['x'] + b['width'] / 2, b['y'] + b['height'] / 2))(pg.locator(s).bounding_box()); tall = pg.viewport_size['height'] > 700
    stick, fire_at, jump_at = mid('#stick'), mid('#bFire'), mid('#bJump'); look_at = (300, 250) if tall else (stick[0] + 330, 150); st = {'mode': None, 'x': 0, 'y': 0}
    def send(kind, pts): cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, x, y in pts]})
    def lift():
        if st.get('down'): send('touchEnd', [])
        st.update(down=False, mode=None)
    def hands(ways, left, dn, fire, jump, dead):
        if ways == '' and not fire: lift(); return
        if dead: ways = ''
        v = {'f': (0, -44), 'b': (0, 44), 'l': (-44, 0), 'r': (44, 0)}; dx = sum(v[w][0] for w in ways or ''); dy = sum(v[w][1] for w in ways or '')
        home = fire_at if fire else look_at; mode = (fire, jump)
        if st['mode'] != mode or abs(st['x']) > 150 or abs(st['y']) > 120:   # other fingers: lift them all, put them down again
            lift(); st.update(mode=mode, x=0, y=0)
            pts = [(1, *stick)]; send('touchStart', pts); pts.append((2, *home)); send('touchStart', pts)
            if jump: pts.append((3, *jump_at)); send('touchStart', pts)
            st['down'] = True
        st['x'] -= clampv(left, 30) / .5; st['y'] += clampv(dn, 15) / .3
        send('touchMove', [(1, stick[0] + dx, stick[1] + dy), (2, home[0] + st['x'], home[1] + st['y'])] + ([(3, *jump_at)] if jump else []))
    return hands
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu'])
    if 'page' in WHAT:
        for tag, w, h, ph in (('pc', 1280, 720, False), ('phone', 844, 390, True), ('upright', 390, 844, True)):
            pg = page(b, w, h, ph); time.sleep(.8); pg.screenshot(path=f'{OUT}{tag}-first.png')
            wide = pg.evaluate("[document.documentElement.scrollWidth-innerWidth,[...document.querySelectorAll('#intro button')].filter(e=>e.getBoundingClientRect().height<43).length]"); check(wide == [0, 0], f'{tag}: fits, buttons 44 px: {wide}')
            secs = begin(pg, 'oa_rpg3dm2', ph); time.sleep(2.5); pg.screenshot(path=f'{OUT}{tag}-start.png'); check(True, f'{tag}: ready in {secs:.1f} s from this PC')
            if tag == 'pc':
                pg.mouse.click(640, 360); time.sleep(.4); check(pg.evaluate('!!document.pointerLockElement'), 'pc: a click takes the mouse')
                a = pg.evaluate('__arena.state().angles[1]'); pg.mouse.move(640, 360); pg.mouse.move(760, 360, steps=6); time.sleep(.3); check(abs(pg.evaluate('__arena.state().angles[1]') - a) > 2, 'pc: the mouse turns the view')
                pg.keyboard.press('Escape'); time.sleep(.3)
                if not pg.evaluate('__arena.state().paused'): pg.evaluate('document.exitPointerLock()'); time.sleep(.3)
            else: pg.tap('#pause'); time.sleep(.3)
            check(pg.evaluate('__arena.state().paused'), f'{tag}: pause'); t0 = pg.evaluate('quake3.peek().cl.snap.serverTime'); time.sleep(1.2)
            check(pg.evaluate('quake3.peek().cl.snap.serverTime') - t0 < 120, f'{tag}: the game stands still in the pause'); pg.screenshot(path=f'{OUT}{tag}-pause.png')
            (pg.tap if ph else pg.click)('#resume'); time.sleep(.5); check(pg.evaluate('quake3.peek().cl.snap.serverTime') - t0 > 120, f'{tag}: and goes on')
            if ph: pg.tap('#mute'); check(pg.evaluate('__arena.state().muted'), f'{tag}: sound off'); check(pg.evaluate("__arena.state().touch"), f'{tag}: pad shown')
            check(not pg.errs, f'{tag}: no errors {pg.errs[:5]}'); pg.context.close()
    if 'pc' in WHAT:
        for m in ARENAS:
            pg = page(b, 1280, 720); begin(pg, m); pg.mouse.move(640, 300); pg.mouse.down(); pg.mouse.up(); match(pg, 'pc-' + m, pc_hands(pg))
            if m == 'oa_rpg3dm2':
                pg.click('#again'); time.sleep(4); s = pg.evaluate('__arena.state()'); check(not s['over'] and s['kills'] == 0 and pg.is_hidden('#over'), f'pc: PLAY AGAIN starts at 0 ({s["kills"]})')
            else:
                pg.click('#other'); pg.wait_for_function('window.__arena&&__arena.state().playing', timeout=60000); check(pg.evaluate('__arena.state().map') == {'wrackdm17': 'ps9ctf', 'ps9ctf': 'oa_rpg3dm2'}[m], 'pc: the next arena opens')
            check(not pg.errs, f'pc {m}: no errors {pg.errs[:5]}'); pg.context.close()
    for tag, w, h in (('phone', 844, 390), ('upright', 390, 844)):
        if tag not in WHAT: continue
        for m in ARENAS if ARENAS[1:] == [] or tag == 'phone' else ['oa_rpg3dm2']:
            pg = page(b, w, h, True); begin(pg, m, True); time.sleep(.5); match(pg, f'{tag}-{m}', phone_hands(pg))
            pg.tap('#again'); time.sleep(4); s = pg.evaluate('__arena.state()'); check(not s['over'] and s['kills'] == 0, f'{tag} {m}: PLAY AGAIN starts at 0 ({s["kills"]})'); pg.screenshot(path=f'{OUT}{tag}-again.png')
            check(not pg.errs, f'{tag} {m}: no errors {pg.errs[:5]}'); pg.context.close()
    b.close()
print('all ok' if not bad else f'{len(bad)} BAD: {bad}'); sys.exit(bool(bad))
