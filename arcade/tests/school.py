# The school (RJ 12-15): the arcade's second room. A marked door in the hall leads to it, its welcome card says what is known and what is not,
# every machine is a walk-up machine that opens a page of the site (a frame over the room on a desktop, a page of its own on a phone), CLOSE and
# Back come back to the school, the door and the ARCADE button lead back to the hall, and the Blueprint machine shows Shatterbelt beside a graph
# of its own code that lights as the code runs. Duet Night is not a game of its own: karaoke/ and ?at=duetnight land in Juke Box Legend's Duet mode.
#   py -3 arcade/tests/school.py [screenshot-folder]
import functools, http.server, pathlib, re, socketserver, sys, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
SHOTS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1] != '-' else None
ONLY = sys.argv[2].split(',') if len(sys.argv) > 2 else None   # e.g. desk,phone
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


# ---------- the files ----------
school = (ROOT / 'arcade/school.js').read_text(encoding='utf-8')
ids = re.findall(r"\{id: '([^']+)'", school)
urls = re.findall(r"url: '([^']+)'", school)
ok(len(ids) >= 6 and ids[0] == 'blueprint', f'the school list: {ids}')
for u in urls:
    path = ROOT / 'arcade' / u.split('#')[0].split('?')[0]
    ok((path / 'index.html' if path.is_dir() or u.split('#')[0].endswith('/') else path).exists(), f'a school machine opens a page that is not there: {u}')
for t, sign in re.findall(r"title: '([^']+)',(?: sign: '([^']+)',)?", school.split('export const INTRO')[0]):
    ok(len(sign or t) <= 16, f'a marquee cannot be read on a phone at {len(sign or t)} letters: {sign or t!r} (give the machine a short sign)')
home = (ROOT / 'index.html').read_text(encoding='utf-8')
ok('href="school/"' in home[home.index('<main'):], "the site's front page does not link the school")
ok('school/?at=blueprint' in home, "the front page does not link Shatterbelt's Blueprint")
for f in ('index.html', 'proof/index.html', '3d/data.json', 'arcade/overlay.js', 'arcade/main.js', 'karaoke/index.html'):
    ok('Duet Night' not in (ROOT / f).read_text(encoding='utf-8'), f'{f} still names Duet Night as a game')
ok('?mode=duet' in (ROOT / 'karaoke/index.html').read_text(encoding='utf-8'), 'karaoke/ does not redirect to the Duet mode')
ok(len((ROOT / 'karaoke/index.html').read_text(encoding='utf-8')) < 1200, 'karaoke/ is more than a redirect')
ok('title: "Duet mode"' in (ROOT / 'jukebox/app.js').read_text(encoding='utf-8'), "Juke Box Legend's menu does not offer the Duet mode")

srv = S(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_address[1]}/'

with sync_playwright() as p:
    br = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])

    def page(w, h, touch):
        c = br.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch); pg = c.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:200] + ' @ ' + pg.url))
        pg.on('console', lambda m: m.type == 'error' and ('/arcade/' in m.location.get('url', '') or '/school/' in m.location.get('url', '') or '/shatterbelt/blueprint' in m.location.get('url', '')) and errs.append(m.text[:300]))
        pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
        return c, pg, errs

    def shot(pg, name):
        if SHOTS: pg.wait_for_timeout(700); pg.screenshot(path=str(SHOTS / (name + '.png')))

    def room(pg, what, near=None, t=60000):
        try: pg.wait_for_function('window.__arcade&&__arcade.timing.ms!==null' + (f"&&__arcade.near==='{near}'" if near else ''), timeout=t); pg.evaluate(PROFILE_OK); return True
        except Exception: ok(False, f'{what}: not in the room{" at " + near if near else ""}: {pg.url}'); return False

    for tag, w, h, touch in (('desk', 1280, 720, False), ('phone', 844, 390, True), ('upright', 412, 800, True)):
        if ONLY and tag not in ONLY: continue
        c, pg, errs = page(w, h, touch)
        press = (lambda sel: pg.locator(sel).first.tap(timeout=8000)) if touch else (lambda sel: pg.locator(sel).first.click(timeout=8000))
        try:
            # hall -> door -> school
            pg.goto(BASE + 'arcade/?offline'); room(pg, f'{tag}: the hall'); pg.wait_for_function('__arcade.hall.ready', timeout=30000)
            door = pg.evaluate("import('../arcade/places.js').then(m=>m.DOOR.front)")
            pg.evaluate(f"__arcade.lobby.place({door['x']},{door['z']},Math.PI)")
            pg.wait_for_function("__arcade.near==='school'", timeout=5000)
            ok('MAD SCIENTIST LAB FOR WORLD DOMINATION' in pg.inner_text('#hubAct'), f'{tag}: the prompt at the door says the full name of the lab: {pg.inner_text("#hubAct")}')
            ok(pg.evaluate("[...document.querySelectorAll('.hlabel')].some(e=>e.textContent.includes('MAD SCIENTIST LAB')&&e.offsetParent)"), f'{tag}: the door has a visible MAD SCIENTIST LAB sign')
            shot(pg, f'school_{tag}_0_door')
            pg.wait_for_timeout(500); press('#hubAct'); pg.wait_for_url('**/school/**', timeout=15000)   # past the 450 ms in which a tap meant for WAVE starts nothing
            room(pg, f'{tag}: the school')
            # the welcome card
            ok(not pg.evaluate("document.querySelector('#schoolIntro').hidden"), f'{tag}: the welcome card is up on arrival')
            txt = pg.inner_text('#schoolIntro .in'); n = len(re.sub(r'(WELCOME TO THE MAD SCIENTIST LAB FOR WORLD DOMINATION|THE MAD SCIENTIST LAB FOR WORLD DOMINATION|MAD SCIENTIST LAB FOR WORLD DOMINATION|WALK IN)', '', txt).split())
            ok(60 <= n <= 90, f'{tag}: the intro is {n} words')
            ok(all(k in txt for k in ('What we know', 'What we do not know', 'What is here')) and 'next token' in txt, f'{tag}: the intro text: {txt[:80]}')
            off = pg.evaluate("(()=>{const r=document.querySelector('#schoolIntro .in').getBoundingClientRect();const b=document.querySelector('#siGo').getBoundingClientRect();return b.bottom>innerHeight||b.top<0||r.right>innerWidth})()")
            ok(not off, f'{tag}: the WALK IN button is off the screen')
            shot(pg, f'school_{tag}_1_intro')
            press('#siGo'); pg.wait_for_function("document.querySelector('#schoolIntro').hidden", timeout=3000)
            pg.wait_for_function('__arcade.hall.ready', timeout=30000); pg.wait_for_timeout(1500); shot(pg, f'school_{tag}_2_room')
            ok(pg.evaluate("!document.querySelector('#lChat').offsetParent"), f'{tag}: the school has no chat box')
            pg.reload(); room(pg, f'{tag}: reload'); ok(pg.evaluate("document.querySelector('#schoolIntro').hidden"), f'{tag}: the welcome card comes back after being read in the same visit')
            press('#siOpen'); ok(not pg.evaluate("document.querySelector('#schoolIntro').hidden"), f'{tag}: INTRO opens the card again'); press('#siGo')
            # every machine: walk up, prompt names it and says what it is
            cabs = pg.evaluate("import('../arcade/places.js').then(m=>m.PLACED.map(s=>({id:s.cab.id,title:s.cab.title,about:s.cab.about,...s.front})))")
            ok([c['id'] for c in cabs].count('blueprint') == 1 and len(cabs) == len(ids), f'{tag}: the school stands {[c["id"] for c in cabs]}')
            for s in cabs:
                pg.evaluate(f"__arcade.lobby.place({s['x']},{s['z']},Math.PI)")
                try: pg.wait_for_function(f"__arcade.near==='{s['id']}'", timeout=4000)
                except Exception: ok(False, f"{tag}: no prompt at {s['id']}"); continue
                t = pg.inner_text('#hubAct'); ok(s['title'] in t and s['about'][:25] in t, f"{tag}: the prompt at {s['id']} does not say what it is: {t!r}")
            # a machine opens its page; CLOSE or Back return to the school
            for gid in ('headhunt', 'blueprint'):
                s = next(x for x in cabs if x['id'] == gid)
                room(pg, f'{tag}: before {gid}'); pg.evaluate(f"__arcade.lobby.place({s['x']},{s['z']},Math.PI)"); pg.wait_for_function(f"__arcade.near==='{gid}'", timeout=5000)
                pg.wait_for_timeout(500); press('#hubAct')
                if touch: pg.wait_for_url(f'**/arcade/play.html?*g={gid}*', timeout=10000)
                pg.wait_for_selector('#arcGame iframe', state='attached', timeout=10000)
                ok(('/headhunt/' if gid == 'headhunt' else '/shatterbelt/blueprint.html') in pg.get_attribute('#arcGame iframe', 'src'), f'{tag}: {gid} opens the wrong page')
                if gid == 'blueprint':
                    fr = None   # the iframe is attached before it has navigated: wait for its address (this raced and failed with StopIteration)
                    for _ in range(100):
                        fr = next((f for f in pg.frames if 'blueprint.html' in f.url), None)
                        if fr: break
                        pg.wait_for_timeout(100)
                    ok(fr, f'{tag}: the Blueprint frame never opened')
                    if not fr: raise AssertionError('no Blueprint frame')
                    try: fr.wait_for_function('window.__blueprint&&__blueprint.graph.nodes.size>=20', timeout=20000)
                    except Exception: ok(False, f'{tag}: the Blueprint graph did not load')
                    try:
                        fr.wait_for_function('window.__blueprint.watching', timeout=20000)
                        fr.wait_for_function("document.querySelector('#game').contentWindow.shatterbelt.mode==='title'", timeout=30000)
                        fr.evaluate("document.querySelector('#game').contentDocument.querySelector('#playBtn').click()"); pg.wait_for_timeout(1800)
                        lit = fr.evaluate("[...__blueprint.hits].filter(([k,h])=>h.n>0).length")
                        ok(lit >= 8, f'{tag}: only {lit} boxes of the Blueprint ran after a second of play')
                        ok(fr.evaluate("document.querySelectorAll('#bp .node').length") == fr.evaluate("__blueprint.graph.nodes.size"), f'{tag}: the page does not draw every box')
                        ok(fr.evaluate("(()=>{const g=document.querySelector('#game').getBoundingClientRect(),b=document.querySelector('#bp').getBoundingClientRect();return g.width>150&&b.width>150&&g.height>150&&b.height>150&&(Math.abs(g.top-b.top)<4||Math.abs(g.left-b.left)<4||g.bottom<=b.top+2||b.bottom<=g.top+2)})()"), f'{tag}: the game and the graph are not side by side')
                    except Exception as e: ok(False, f'{tag}: the Blueprint is not watching the game: {str(e)[:120]}')
                    shot(pg, f'school_{tag}_3_blueprint')
                pg.wait_for_timeout(500)
                if touch and not pg.is_visible('#arcClose'): press('#arcTab')
                press('#arcClose')
                if touch: pg.wait_for_url(lambda u: 'play.html' not in u, timeout=10000)
                room(pg, f'{tag}: CLOSE leaves {gid} for the school', gid)
                ok('/school/' in pg.url and pg.evaluate("!document.querySelector('#arcGame iframe')"), f'{tag}: {gid} CLOSE did not return to the school: {pg.url}')
            # the way back: the door, and the ARCADE button
            back = pg.evaluate("import('../arcade/places.js').then(m=>m.DOOR.front)")
            pg.evaluate(f"__arcade.lobby.place({back['x']},{back['z']},Math.PI)"); pg.wait_for_function("__arcade.near==='arcade'", timeout=5000)
            press('#hubAct'); pg.wait_for_url('**/arcade/**', timeout=15000); room(pg, f'{tag}: the door leads back to the hall', 'school')
            # play-test 12-17: the avatar came back standing in the door frame, half hidden by it
            off = pg.evaluate("import('../arcade/places.js').then(m=>{const p=__arcade.lobby.pos||null,d=m.DOOR;return {a:d.arrive||null,f:d.front}})")
            ok(off['a'] and abs(off['a']['x'] - off['f']['x']) >= 0.9, f'{tag}: back from the school the avatar stands clear of the door frame: {off}')
            pg.goto(BASE + 'school/?offline'); room(pg, f'{tag}: school again')
            press('#toArcade'); pg.wait_for_url('**/arcade/**', timeout=15000); room(pg, f'{tag}: the ARCADE button leads back to the hall')
        except Exception as e:
            import traceback   # an exception with no message used to print as a bare "FAIL desk:"; say what it was and which line
            f = traceback.extract_tb(e.__traceback__)[0]
            ok(False, f'{tag}: {type(e).__name__} at school.py:{f.lineno} ({f.line}) ' + ' | '.join(str(e).splitlines()[:4])[:500])
        ok(not errs, f'{tag}: page errors {errs[:3]}')
        c.close()

    # play-test 12-17: START LESSON 1 did not mark the welcome card seen, so Back to the lab asked for lesson 1 again
    c, pg, errs = page(915, 412, True)
    pg.goto(BASE + 'school/?offline'); room(pg, 'a fresh visit')
    pg.locator('#siStart').tap(); pg.wait_for_url('**/lessons/priorgpt/**', timeout=15000)
    pg.wait_for_selector('#toLab'); pg.locator('#toLab').tap(); pg.wait_for_url(lambda u: 'lessons' not in u, timeout=15000)
    room(pg, 'back from lesson 1'); ok(pg.evaluate("document.querySelector('#schoolIntro').hidden"), 'the welcome card is back after START LESSON 1 and Back to the lab')
    c.close()
    # old links
    c, pg, errs = page(1280, 720, False)
    for path, want in (('karaoke/', '/jukebox/'), ('karaoke/?x=1', 'mode=duet'), ('arcade/play.html?g=shatterbelt&room=', '/school/'), ('arcade/?at=minebot', '/school/'), ('arcade/play.html?g=minebot', 'g=minebot&room=school')):
        pg.goto(BASE + path); pg.wait_for_timeout(1500); ok(want in pg.url, f'{path} lands at {pg.url}, wanted {want}')
    pg.goto(BASE + 'jukebox/?mode=duet'); pg.wait_for_timeout(3000)
    ok(pg.evaluate("!!document.querySelector('#duet')&&!document.querySelector('#duet').hidden"), 'the Duet mode does not open from ?mode=duet')
    c.close(); br.close()

print('ok   arcade school: every check' if not bad else f'FAIL arcade school ({len(bad)})')
sys.exit(1 if bad else 0)
