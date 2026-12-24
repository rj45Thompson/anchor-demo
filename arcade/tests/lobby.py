# The arcade is the parent page (RJ 12-14 "remove arcade from BossRipper since that will now be a parent"): every game has a cabinet in the
# hall, Boss Ripper is one of them and opens its own page (void-titan/?play) whose CLOSE and Back return here, a desktop plays the other
# games in a frame over the hall and a phone on a page of its own, the site's front page starts with the arcade, and old links still arrive.
#   py -3 arcade/tests/lobby.py [screenshot-folder]
import functools, http.server, pathlib, re, socketserver, sys, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
SHOTS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)


# arcade-profile: a first visit to the hall opens on CREATE YOUR PROFILE; these checks are about the hall, so they take the offered profile
PROFILE_OK = "(()=>{const p=document.querySelector('#profile');if(p&&!p.hidden)document.querySelector('#pfGo').click();return true})()"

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


# Boss Ripper's screens: menu entry -> (the card it opens, how to close it)
ENTRIES = {'gate': ('hubsheet', '#hsBack'), 'party': ('hubsheet', '#hsBack'), 'training': ('hubsheet', '#hsBack'), 'theatre': ('hubsheet', '#hsBack'),
           'versus': ('vsset', '#vsBack'), 'armory': ('shop', '#shop [data-close]'), 'pit': ('lobby', '#hall [data-a=close]'),
           'mirror': ('select', '#bBack'), 'notice': ('profile', '#bPrBack'), 'workshop': ('mods', '#mBack'), 'shrine': ('settings', '#stBack')}
CARDS = "[...document.querySelectorAll('.card')].filter(c=>!c.hidden&&c.id!=='rot'&&!c.classList.contains('ghost')).map(c=>c.id)"

# ---------- the files ----------
room = (ROOT / 'arcade/room.js').read_text(encoding='utf-8')
ids = re.findall(r"(?m)^\s*\{id: '([^']+)'", room)   # line-start only: a commented-out cabinet (whomp, 12-21) is not a cabinet
ids = [i for i in ids if i not in ('quake', 'gembrawl', 'wordwheel', 'ringroll', 'whomp', 'grabnight', 'rimriot', 'partygames', 'airhockey', 'wobbletower', 'volley', 'hurdle', 'coinrain')]   # Quake stands in the Quake room now (RJ 12-21; arcade/tests/quake-room.py)
for want in ('bossripper', 'emberreach', 'starfighter', 'jukebox', 'tidewall', 'breakout', 'dragrace', 'doom', '2048', 'tyrian', 'jazz', 'omf'):
    ok(want in ids, f'the arcade has no cabinet for {want}')
home = (ROOT / 'index.html').read_text(encoding='utf-8')
main = home[home.index('<main'):]
ok(0 <= main.find('href="arcade/"') < main.find('<h1'), "the site's front page does not start with the way into the arcade")
menu = home[home.find('id="menu"'):]
ok(0 <= menu.find('href="arcade/"') < menu.find('href="3d/"'), "the arcade is not the first entry of the site's menu")
for f in ('void-titan/hubarcade.js', 'void-titan/hubcabs.js', 'void-titan/arcadehall.js', 'void-titan/lobby.js', 'void-titan/arcadehall', 'void-titan/town'):
    ok(not (ROOT / f).exists(), f'the game still holds arcade or town code: {f}')

srv = S(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_address[1]}/'

with sync_playwright() as p:
    br = p.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])

    def page(w, h, touch):
        c = br.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch); pg = c.new_page(); errs = []
        pg.on('pageerror', lambda e: ('/void-titan/' in (e.stack or '') or '/arcade/' in (e.stack or '')) and errs.append(str(e)[:200] + ' | ' + (e.stack or '')[:400] + ' @ ' + pg.url))
        # a game in the frame has its own checks; only the arcade's and Boss Ripper's own pages are judged here
        pg.on('console', lambda m: m.type == 'error' and ('/void-titan/' in m.location.get('url', '') or '/arcade/' in m.location.get('url', '')) and errs.append(m.text[:300]))
        pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
        return c, pg, errs

    def cards(pg): return pg.evaluate(CARDS)

    def wait_cards(pg, want, what, t=15000):
        try: pg.wait_for_function(f"window.__sbfHub&&JSON.stringify({CARDS})==='{want}'.replace(/.*/,m=>JSON.stringify(m.split(',')))", timeout=t); return True
        except Exception: ok(False, f'{what}: wanted [{want}], at {pg.url}'); return False

    def shot(pg, name):
        if SHOTS: pg.wait_for_timeout(900); pg.screenshot(path=str(SHOTS / (name + '.png')))

    def hall(pg, what, near=None, t=60000):
        try: pg.wait_for_function('window.__arcade&&__arcade.timing.ms!==null' + (f"&&__arcade.near==='{near}'" if near else ''), timeout=t); pg.evaluate(PROFILE_OK); return True
        except Exception: ok(False, f'{what}: not in the hall{" at " + near if near else ""}: {pg.url}'); return False

    for tag, w, h, touch in (('desk', 1280, 720, False), ('phone', 844, 390, True), ('upright', 390, 844, True)):
        c, pg, errs = page(w, h, touch)
        press = (lambda sel: pg.locator(sel).first.tap(timeout=8000)) if touch else (lambda sel: pg.locator(sel).first.click(timeout=8000))
        try:
            pg.goto(BASE + 'arcade/?offline'); hall(pg, f'{tag}: the arcade opens in the hall')
            pg.wait_for_function('__arcade.hall.ready', timeout=30000); pg.wait_for_timeout(2500); shot(pg, tag + '_1_hall')
            cabs = pg.evaluate("import('../arcade/places.js').then(m=>m.PLACED.map(s=>({id:s.cab.id,...s.front,pre:!!s.cab.preAlpha,broken:!!s.cab.broken})))")
            ok(sorted(s['id'] for s in cabs) == sorted(ids), f'{tag}: the hall does not stand every cabinet')
            at = lambda s: pg.evaluate(f"__arcade.lobby.place({s['x']},{s['z']},Math.PI)")
            for s in cabs:
                at(s)
                try: pg.wait_for_function(f"__arcade.near==='{s['id']}'&&document.querySelector('#hubAct').innerText.includes('{'PC ONLY' if touch and s['broken'] else 'PLAY'}')", timeout=4000)
                except Exception: ok(False, f"{tag}: no PLAY prompt at {s['id']}")
            boss = next(s for s in cabs if s['id'] == 'bossripper')

            def open_boss():
                hall(pg, f'{tag}: before Boss Ripper'); pg.wait_for_timeout(500); at(boss); pg.wait_for_function("__arcade.near==='bossripper'", timeout=5000)
                if touch: press('#hubAct')
                else: pg.keyboard.press('KeyE')
                pg.wait_for_url('**/void-titan/**', timeout=10000); return wait_cards(pg, 'gamemenu', f'{tag}: the Boss Ripper cabinet opens its page at its menu', 60000)

            at(boss); pg.wait_for_timeout(1000); shot(pg, tag + '_2_at_boss')
            open_boss(); shot(pg, tag + '_3_menu')
            ok('offline' in pg.url, f'{tag}: ?offline is lost on the way to the game: {pg.url}')
            off = pg.evaluate("""[...document.querySelectorAll('#gamemenu button')].filter(b=>{const r=b.getBoundingClientRect();return r.width<1||r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1}).map(b=>b.textContent.trim())""")
            ok(not off, f'{tag}: menu entries off the screen: {off}')
            have = pg.evaluate("[...document.querySelectorAll('#gamemenu [data-st]')].map(b=>b.dataset.st)")
            ok(sorted(have) == sorted(ENTRIES), f'{tag}: the menu reaches every screen: {have}')
            for sid, (card, back) in ENTRIES.items():
                try:
                    press(f'#gamemenu [data-st={sid}]')
                    if not wait_cards(pg, card, f'{tag}: menu entry {sid}'): raise RuntimeError('stuck')
                    if sid == 'pit': pg.wait_for_function("!document.querySelector('#hall').hidden", timeout=5000)
                    if tag != 'upright' or sid in ('gate', 'pit'): shot(pg, f'{tag}_4_{sid}')
                    press(back)
                    if not wait_cards(pg, 'gamemenu', f'{tag}: back from {sid} returns to the game menu'): raise RuntimeError('stuck')
                except Exception as e:
                    ok(False, f'{tag}: entry {sid}: {str(e).splitlines()[0]}')
                    pg.goto(BASE + 'void-titan/?offline&play'); wait_cards(pg, 'gamemenu', f'{tag}: reload after {sid}')
            # a fight comes back to the game's menu
            press('#gamemenu [data-st=gate]'); wait_cards(pg, 'hubsheet', f'{tag}: FIGHT'); press('#bSolo'); wait_cards(pg, 'select', f'{tag}: hero select')
            pg.wait_for_timeout(600); press('#bFight'); wait_cards(pg, 'bosssel', f'{tag}: boss select', 20000); shot(pg, tag + '_5_bosssel')
            press('#bsLeave'); wait_cards(pg, 'gamemenu', f'{tag}: leaving the fight lands on the game menu')
            # every way out of the game lands in the arcade, at Boss Ripper's cabinet
            for how, do in (('CLOSE', lambda: press('#gmClose')), ('BACK TO ARCADE', lambda: press('#gmBack')), ('Escape', lambda: pg.keyboard.press('Escape')), ('the phone Back button', lambda: pg.go_back())):
                if '/void-titan/' not in pg.url: open_boss()
                else: wait_cards(pg, 'gamemenu', f'{tag}: before {how}')
                do()
                try: pg.wait_for_url('**/arcade/**', timeout=10000)
                except Exception: ok(False, f'{tag}: {how} does not return to the arcade: {pg.url}'); continue
                hall(pg, f'{tag}: {how} returns to the arcade', 'bossripper' if how != 'the phone Back button' else None)
            # another game: a frame over the hall on a desktop, a page of its own on a phone; CLOSE and Back return
            for k, gid in enumerate(('2048', 'dragrace', 'emberreach')):
                if gid != '2048' and tag != 'desk' and gid == 'emberreach': continue
                d = next(s for s in cabs if s['id'] == gid)
                hall(pg, f'{tag}: before {gid}'); pg.wait_for_timeout(500); at(d); pg.wait_for_function(f"__arcade.near==='{gid}'", timeout=5000)
                press('#hubAct')
                if touch: pg.wait_for_url(f'**/arcade/play.html?*g={gid}*', timeout=10000)
                pg.wait_for_selector('#arcGame iframe', state='attached', timeout=10000)
                src = pg.get_attribute('#arcGame iframe', 'src')
                want_src = {'2048': '/games/tidepals/', 'dragrace': '/dragrace/', 'emberreach': 'rj45thompson.github.io/starfighter/remix/'}[gid]
                ok(want_src in src, f'{tag}: {gid} opens {src}')
                if touch: ok(pg.evaluate("document.querySelectorAll('canvas').length") == 0, f'{tag}: the phone keeps the hall\'s renderer under {gid}')
                pg.wait_for_timeout(700)
                # play-test 12-17: CLOSE sat on games' own top-left buttons (Quake's MENU, Tidewall's SETTINGS) and threw the player out
                g = pg.evaluate("(()=>{const r=s=>{const b=document.querySelector(s).getBoundingClientRect();return [b.left,b.top,b.right,b.bottom]};return {c:r('#arcClose'),f:r('#arcGame iframe')}})()")
                if touch:   # RJ 12-17: nothing of the arcade's stays over a game or takes a strip of it; CLOSE comes back from a tab at the top edge
                    pg.wait_for_timeout(3000)
                    ok(not pg.is_visible('#arcClose'), f'{tag}: CLOSE is still on the screen 3.7 s into {gid}')
                    ok(pg.evaluate("(()=>{const b=document.querySelector('#arcGame iframe').getBoundingClientRect();return b.left<2&&b.top<2&&b.width>innerWidth-4&&b.height>innerHeight-4})()"), f'{tag}: {gid} does not have the whole screen')
                    press('#arcTab'); pg.wait_for_selector('#arcClose', state='visible', timeout=3000)
                else: ok(g['c'][2] <= g['f'][0] or g['c'][3] <= g['f'][1], f'{tag}: CLOSE lies over the picture of {gid}: {g}')
                press('#arcClose')
                if touch: pg.wait_for_url(lambda u: 'play.html' not in u, timeout=10000)
                hall(pg, f'{tag}: CLOSE leaves {gid} for the hall', gid)
                ok(pg.evaluate("!document.querySelector('#arcGame iframe')"), f'{tag}: {gid} is still up after CLOSE')
        except Exception as e:
            ok(False, f'{tag}: {(str(e).splitlines() or [repr(e)])[0][:300]}')
        ok(not errs, f'{tag}: page errors {errs[:3]}')
        c.close()

    # ---------- old links and deep links ----------
    c, pg, errs = page(1280, 720, False)
    links = (('void-titan/?offline&play', 'gamemenu', '?play opens Boss Ripper'), ('void-titan/?offline&at=bossripper', 'gamemenu', '?at=bossripper'),
             ('void-titan/?offline&at=arcade', 'hall', 'the old ?at=arcade'), ('void-titan/?offline&at=doom', 'hall:doom', '?at=<cabinet>'),
             ('void-titan/?offline&at=armory', 'shop', '?at=armory'), ('void-titan/?offline&at=gate', 'hubsheet', '?at=gate'),
             ('void-titan/?offline&at=pit', 'lobby', '?at=pit'), ('void-titan/?offline&at=nonsense', 'hall', 'an unknown ?at= is the arcade'),
             ('void-titan/?offline', 'title', 'the game\'s own address'), ('void-titan/?offline&room=ABCD', 'select', 'a room invite'),
             ('arcade/?offline', 'hall', 'the arcade/ address'), ('arcade/?offline&at=karaoke', 'hall:jukebox', 'the old karaoke link'), ('arcade/?offline&at=duetnight', 'hall:jukebox', 'the old Duet Night link'),
             ('arcade/?offline&at=school', 'hall:school', 'coming back from the school'), ('arcade/?offline&at=shatterbelt', 'school:blueprint', 'the old Shatterbelt cabinet link goes to the school'),
             ('arcade/?offline&at=armory', 'shop', 'a screen asked of the arcade'), ('arcade/?offline&room=ABCD', 'select', 'a room invite to the arcade'))
    for path, want, what in links:
        try:
            pg.goto(BASE + path)
            if want.startswith('school'):
                pg.wait_for_url('**/school/**', timeout=30000); pg.wait_for_function(f"window.__arcade&&__arcade.timing.ms!==null&&__arcade.near==='{want[7:]}'", timeout=60000)
            elif want.startswith('hall'):
                pg.wait_for_url('**/arcade/**', timeout=30000); hall(pg, f'link {what} ({path})', want[5:] or None)
            else: wait_cards(pg, want, f'link {what} ({path})', 60000)
        except Exception as e:
            ok(False, f'link {what}: {str(e).splitlines()[0][:200]}')
    ok(not errs, f'links: page errors {errs[:3]}')
    c.close()
    br.close()

print('ok   arcade lobby: every check' if not bad else f'FAIL arcade lobby ({len(bad)})')
sys.exit(1 if bad else 0)
