# one-lobby (RJ 12-14 "one lobby that's an arcade ... then it's all just arcade games"): the night street is the front door, every game
# is a cabinet, Boss Ripper is the big one and its cabinet opens its own menu with every former town screen, closing anything lands back in
# the street, and the old links still lead somewhere right.
#   py -3 void-titan/polish/week/checks/one_lobby.py [screenshot-folder]
import functools, http.server, pathlib, re, socketserver, sys, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[4]
SHOTS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)


class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass


class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, request, client_address):
        if isinstance(sys.exc_info()[1], (ConnectionError,)): return
        super().handle_error(request, client_address)


bad = []
def ok(c, m):
    if not c: bad.append(m); print('FAIL ' + m, flush=True)


# the former town screens: menu entry -> (the card it opens, how to close it)
ENTRIES = {'gate': ('hubsheet', '#hsBack'), 'party': ('hubsheet', '#hsBack'), 'training': ('hubsheet', '#hsBack'), 'theatre': ('hubsheet', '#hsBack'),
           'versus': ('vsset', '#vsBack'), 'armory': ('shop', '#shop [data-close]'), 'pit': ('lobby', '#hall [data-a=close]'),
           'mirror': ('select', '#bBack'), 'notice': ('profile', '#bPrBack'), 'workshop': ('mods', '#mBack'), 'shrine': ('settings', '#stBack')}
CARDS = "[...document.querySelectorAll('.card')].filter(c=>!c.hidden&&c.id!=='rot'&&!c.classList.contains('ghost')).map(c=>c.id)"

# ---------- the files ----------
room = (ROOT / 'arcade/room.js').read_text(encoding='utf-8')
ids = re.findall(r"\{id: '([^']+)'", room)
ok('bossripper' in ids and 'duetnight' not in ids, f'arcade/room.js lists Boss Ripper and no Duet Night cabinet: {ids}')
ok(re.search(r'href="arcade/"', (ROOT / 'index.html').read_text(encoding='utf-8')), "the site's Games section points at the lobby (arcade/)")

srv = S(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_address[1]}/'

with sync_playwright() as p:
    br = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])

    def page(w, h, touch, seen=True):
        c = br.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch); pg = c.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
        pg.on('console', lambda m: m.type == 'error' and errs.append(m.text[:300]))
        if seen: pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
        return c, pg, errs

    def cards(pg): return pg.evaluate(CARDS)

    def wait_cards(pg, want, what, t=12000):
        try: pg.wait_for_function(f"JSON.stringify({CARDS})==='{want}'.replace(/.*/,m=>JSON.stringify(m?m.split(','):[]))&&!(window.__sbfHub&&__sbfHub.anim)", timeout=t); return True
        except Exception: ok(False, f'{what}: wanted [{want}], on screen {cards(pg)}'); return False

    def shot(pg, name):
        if SHOTS: pg.wait_for_timeout(900); pg.screenshot(path=str(SHOTS / (name + '.png')))

    def load(pg, path):
        pg.goto(BASE + path); pg.wait_for_function('window.__sbf&&window.__sbfHub', timeout=60000); pg.wait_for_timeout(600)

    for tag, w, h, touch in (('desk', 1280, 720, False), ('phone', 844, 390, True), ('upright', 390, 844, True)):
        c, pg, errs = page(w, h, touch)
        press = (lambda sel: pg.locator(sel).first.tap(timeout=5000)) if touch else (lambda sel: pg.locator(sel).first.click(timeout=5000))
        try:
            load(pg, 'void-titan/?offline')
            title = pg.evaluate("document.querySelector('#title').innerText")
            ok('ARCADE' in title and 'BOSS FIGHT' not in title, f'{tag}: the front door is the arcade, not one game: {title[:60]!r}')
            shot(pg, tag + '_1_title')
            press('#bContinue:visible, #bEnter:visible'); wait_cards(pg, 'lobby', f'{tag}: one press walks into the lobby')
            pg.wait_for_function("__sbfHub.timing.ms!==null", timeout=30000); pg.wait_for_timeout(4000)
            shot(pg, tag + '_2_lobby')
            # no town building is a way into anything any more
            prompts = pg.evaluate("""async()=>{const m=await import('./hubstations.js'),out=[];for(const s of m.STATIONS){__sbf.lobby.place(s.door.x,s.door.z,0);
              await new Promise(r=>setTimeout(r,120));if(__sbfHub.near)out.push(s.id)}return out}""")
            ok(not prompts, f'{tag}: town doors still open screens: {prompts}')
            ok(not pg.evaluate("[...document.querySelectorAll('.hlabel')].some(e=>e.dataset.st)"), f'{tag}: town buildings still carry station labels')
            cabs = pg.evaluate("import('./hubcabs.js').then(m=>m.PLACED.map(s=>({id:s.cab.id,x:s.x,z:s.z,scale:s.scale,front:s.front})))")
            boss = next((s for s in cabs if s['id'] == 'bossripper'), None)
            ok(boss and boss['x'] == 0 and all(boss['scale'] > s['scale'] for s in cabs if s is not boss), f'{tag}: Boss Ripper is the biggest cabinet, in the middle')
            if not boss: raise RuntimeError('no Boss Ripper cabinet')
            dates = pg.evaluate("import('../arcade/room.js').then(async m=>{const h=await import('./hubcabs.js');return h.PLACED.filter(s=>s.cab.id!==h.BOSS_ID).sort((a,b)=>a.x-b.x).map(s=>s.cab.released)})")
            ok(dates == sorted(dates, reverse=True), f'{tag}: the machines do not stand newest first, left to right: {dates}')
            at_boss = lambda: pg.evaluate(f"__sbf.lobby.place({boss['front']['x']},{boss['front']['z']},Math.PI)")

            def open_boss():
                at_boss(); pg.wait_for_function("!document.querySelector('#hubAct').hidden&&document.querySelector('#hubAct').innerText.includes('BOSS RIPPER')", timeout=5000)
                if touch: press('#hubAct')
                else: pg.keyboard.press('KeyE')
                return wait_cards(pg, 'gamemenu', f'{tag}: the Boss Ripper cabinet opens its menu')

            at_boss(); pg.wait_for_timeout(1200); shot(pg, tag + '_3_at_boss')
            open_boss(); shot(pg, tag + '_4_menu')
            off = pg.evaluate("""[...document.querySelectorAll('#gamemenu button')].filter(b=>{const r=b.getBoundingClientRect();return r.width<1||r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1}).map(b=>b.textContent.trim())""")
            ok(not off, f'{tag}: menu entries off the screen: {off}')
            have = pg.evaluate("[...document.querySelectorAll('#gamemenu [data-st]')].map(b=>b.dataset.st)")
            ok(sorted(have) == sorted(ENTRIES), f'{tag}: the menu reaches every former town screen: {have}')
            for sid, (card, back) in ENTRIES.items():
                try:
                    press(f'#gamemenu [data-st={sid}]')
                    if not wait_cards(pg, card, f'{tag}: menu entry {sid}'): raise RuntimeError('stuck')
                    if sid == 'pit': pg.wait_for_function("!document.querySelector('#hall').hidden", timeout=5000)
                    if tag != 'upright' or sid in ('gate', 'pit'): shot(pg, f'{tag}_5_{sid}')
                    press(back)
                    if not wait_cards(pg, 'gamemenu', f'{tag}: back from {sid} returns to the game menu'): raise RuntimeError('stuck')
                except Exception as e:
                    ok(False, f'{tag}: entry {sid}: {str(e).splitlines()[0]}')
                    load(pg, 'void-titan/?offline&play'); wait_cards(pg, 'gamemenu', f'{tag}: reload after {sid}')
            # every way out of the menu lands in the street
            for how, do in (('CLOSE', lambda: press('#gmClose')), ('BACK TO ARCADE', lambda: press('#gmBack')), ('Escape', lambda: pg.keyboard.press('Escape')), ('the phone Back button', lambda: pg.go_back())):
                if cards(pg) != ['gamemenu']: open_boss()
                do(); wait_cards(pg, 'lobby', f'{tag}: {how} leaves Boss Ripper for the lobby')
            ok(pg.url.startswith(BASE + 'void-titan/'), f'{tag}: still on the lobby page: {pg.url}')
            # a fight comes back to the game's menu, and Back from there to the street
            open_boss(); press('#gamemenu [data-st=gate]'); wait_cards(pg, 'hubsheet', f'{tag}: FIGHT'); press('#bSolo'); wait_cards(pg, 'select', f'{tag}: hero select')
            pg.wait_for_timeout(600); press('#bFight'); wait_cards(pg, 'bosssel', f'{tag}: boss select', 20000); shot(pg, tag + '_6_bosssel')
            press('#bsLeave'); wait_cards(pg, 'gamemenu', f'{tag}: leaving the fight lands on the game menu'); press('#gmBack'); wait_cards(pg, 'lobby', f'{tag}: and Back to the lobby')
            # another game: its cabinet, and CLOSE
            d = next(s for s in cabs if s['id'] == '2048')
            pg.evaluate(f"__sbf.lobby.place({d['front']['x']},{d['front']['z']},Math.PI)"); pg.wait_for_timeout(400)
            press('#hubAct'); pg.wait_for_timeout(500); ok(pg.evaluate("!!document.querySelector('#arcGame iframe')"), f'{tag}: 2048 opens from its cabinet')
            press('#arcClose'); wait_cards(pg, 'lobby', f'{tag}: CLOSE returns to the lobby')
        except Exception as e:
            ok(False, f'{tag}: {str(e).splitlines()[0][:300]}')
        ok(not errs, f'{tag}: page errors {errs[:3]}')
        c.close()

    # ---------- old links and deep links ----------
    c, pg, errs = page(1280, 720, False)
    for path, want, what in (('void-titan/?offline&play', 'gamemenu', '?play opens Boss Ripper'), ('void-titan/?offline&at=bossripper', 'gamemenu', '?at=bossripper'),
                             ('void-titan/?offline&at=arcade', 'lobby', 'the old ?at=arcade'), ('void-titan/?offline&at=doom', 'lobby', '?at=<cabinet>'),
                             ('void-titan/?offline&at=armory', 'shop', '?at=armory'), ('void-titan/?offline&at=gate', 'hubsheet', '?at=gate'),
                             ('void-titan/?offline&at=pit', 'lobby', '?at=pit'), ('void-titan/?offline&at=nonsense', 'title', 'an unknown ?at= is the front door'),
                             ('arcade/?offline', 'title', 'the old arcade/ address'), ('void-titan/?offline&room=ABCD', 'select', 'a room invite')):
        try:
            load(pg, path); wait_cards(pg, want, f'link {what} ({path})')
            if 'at=doom' in path: pg.wait_for_timeout(600); ok('DOOM' in pg.inner_text('#hubAct'), 'link ?at=doom stands at the Doom cabinet')
            if path.startswith('arcade/'): ok('/void-titan/' in pg.url, f'arcade/ leads to the lobby: {pg.url}')
        except Exception as e:
            ok(False, f'link {what}: {str(e).splitlines()[0][:200]}')
    ok(not errs, f'links: page errors {errs[:3]}')
    c.close()
    br.close()

print('ok   one lobby: every check' if not bad else f'FAIL one lobby ({len(bad)})')
sys.exit(1 if bad else 0)
