#!/usr/bin/env python3
"""RJ's phone list for the arcade lobby, one part each. Needs Playwright and Google Chrome.

py -3 test/lobby_five_check.py [avatar|front|invite|fullscreen|broken ...] [--shots folder]
"""
import functools, http.server, json, re, socketserver, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
args = sys.argv[1:]
SHOTS = None
if '--shots' in args:
    i = args.index('--shots'); SHOTS = Path(args[i + 1]); SHOTS.mkdir(parents=True, exist_ok=True); del args[i:i + 2]
PARTS = args or ['avatar', 'front', 'invite', 'fullscreen', 'broken']
UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36'
bad = []


def ok(c, m):
    print(('ok   ' if c else 'FAIL ') + m, flush=True)
    if not c:
        bad.append(m)


class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm'}

    def log_message(self, *a): pass


class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    request_queue_size = 128
    def handle_error(self, *a): pass


srv = S(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_address[1]}/'
SIZES = [(412, 800), (844, 390)]
READY = 'window.__arcade&&__arcade.timing.ms!==null'


def phone(br, w=412, h=800):
    c = br.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True, user_agent=UA)
    c.add_init_script("localStorage.setItem('sbf-title-seen','1')")
    return c, c.new_page()


def hall(pg, path='arcade/?offline'):
    pg.goto(BASE + path); pg.wait_for_function(READY, timeout=60000)


def shot(pg, name):
    if SHOTS:
        pg.wait_for_timeout(1500); pg.screenshot(path=str(SHOTS / (name + '.png')))


def avatar(br):
    for w, h in SIZES:
        t = f'avatar {w}x{h}'
        c, pg = phone(br, w, h)
        hall(pg)
        b = pg.locator('#hubAvatar')
        ok(b.count() == 1 and b.is_visible(), f'{t}: the lobby has an AVATAR button')
        if not b.count():
            c.close(); continue
        b.tap()
        n = pg.evaluate("import('../void-titan/sim.js').then(s=>import('../void-titan/save.js').then(v=>s.ROSTER.filter(r=>!r.lock||v.save.data.unlocks.heroes).length))")
        ok(pg.locator('#avPick button[data-ch]').count() == n and n > 10, f'{t}: the picker lists the {n} heroes you can use')
        try:
            pg.wait_for_function("[...document.querySelectorAll('#avPick button[data-ch] img')].filter(i=>i.naturalWidth>0).length>=%d" % n, timeout=90000)
            ok(True, f'{t}: every hero has a portrait')
        except Exception:
            ok(False, f'{t}: every hero has a portrait')
        shot(pg, f'avatar_picker_{w}x{h}')
        pg.locator('#avPick button[data-ch="3"]').tap()
        ok(not pg.locator('#avPick').is_visible(), f'{t}: picking closes the picker')
        try:
            pg.wait_for_function('__arcade.lobby.me.heroCh===3&&__arcade.lobby.me.hero&&__arcade.lobby.me.hero.group.parent', timeout=30000)
            ok(True, f'{t}: the walking avatar is the picked hero at once')
        except Exception:
            ok(False, f'{t}: the walking avatar is the picked hero at once')
        shot(pg, f'avatar_applied_{w}x{h}')
        hall(pg)
        ok(pg.evaluate('__arcade.lobby.me.heroCh') == 3, f'{t}: the pick is remembered after a reload')
        c.close()
    # what the others see: the hello and a later change, on a stand-in lobby socket
    c, pg = phone(br)
    sent = []
    def serve(ws):
        def got(msg):
            m = json.loads(msg); sent.append(m)
            if m['t'] == 'hello':
                ws.send(json.dumps({'t': 'lwelcome', 'id': 5}))
        ws.on_message(got)
    pg.route_web_socket(re.compile(r'.*/lobby/.*'), serve)
    hall(pg, 'arcade/?server=ws://127.0.0.1:9')
    pg.wait_for_function("__arcade.net==='online'", timeout=30000)
    if pg.locator('#hubAvatar').count():
        pg.locator('#hubAvatar').tap(); pg.locator('#avPick button[data-ch="7"]').tap(); pg.wait_for_timeout(800)
    ok({'t': 'hero', 'ch': 7} in sent, "avatar: a pick while online is sent to the room server ({t:'hero'}, the message it already takes)")
    hall(pg, 'arcade/?server=ws://127.0.0.1:9')
    pg.wait_for_function("__arcade.net==='online'", timeout=30000)
    hellos = [m for m in sent if m['t'] == 'hello']
    ok(len(hellos) >= 2 and hellos[-1]['ch'] == 7, 'avatar: the next visit joins the room as the picked hero')
    c.close()


def front(br):
    for w, h in SIZES + [(1440, 900)]:
        t = f'front {w}x{h}'
        c, pg = phone(br, w, h) if w < 1000 else (br.new_context(viewport={'width': w, 'height': h}),) * 2
        if w >= 1000:
            pg = c.new_page()
        pg.goto(BASE, wait_until='load')
        leaves = pg.evaluate("""[...document.querySelectorAll('#tree li.gr[data-sec=games] li.leaf a.row')].map(a=>[a.textContent.trim(), a.getAttribute('href')])""")
        ok(leaves and leaves[0][1] == 'arcade/' and 'lobby' in leaves[0][0].lower(), f'{t}: the Arcade lobby is the first entry under Games in the side menu')
        direct = [l for l in leaves if not re.match(r'(arcade/|school/|gga/)', l[1])]
        ok(not direct, f'{t}: every game in the side menu opens in the arcade or the school {direct or ""}')
        first = pg.evaluate("""(()=>{const a=document.querySelector('#games .cards > *:first-child a[href]');return a&&a.getAttribute('href')})()""")
        ok(first == 'arcade/', f'{t}: the Arcade lobby is the first card in the Games section (got {first})')
        hrefs = pg.evaluate("""[...document.querySelectorAll('#games a[href], #broken a[href]')].map(a=>a.getAttribute('href'))""")
        keep = r'(arcade/|school/|#|phonepad/|gga/|https://github.com/|games/RJ_Thompson_Resume.pdf|shatterbelt/#built)'
        direct = sorted({x for x in hrefs if not re.match(keep, x)})
        ok(not direct, f'{t}: no game card links straight to a game {direct or ""}')
        for href in {x for x in hrefs if x.startswith('arcade/play.html?g=')}:
            if w < 1000: continue
            p2 = c.new_page(); p2.goto(BASE + href)
            try:
                p2.wait_for_selector('#arcGame iframe', state='attached', timeout=10000); ok(True, f'{t}: {href} opens a game in the arcade')
            except Exception:
                ok(False, f'{t}: {href} opens a game in the arcade')
            p2.close()
        if SHOTS:
            if w < 1000:
                pg.evaluate("""document.body.classList.add('menuOpen');document.querySelector('#tree li.gr[data-sec=games]').scrollIntoView()""")
                shot(pg, f'front_menu_{w}x{h}')
                pg.evaluate("""document.body.classList.remove('menuOpen');scrollTo({top:document.querySelector('#games').getBoundingClientRect().top+scrollY,behavior:'instant'})""")
            else:
                pg.evaluate("""scrollTo({top:document.querySelector('#games').getBoundingClientRect().top+scrollY,behavior:'instant'})""")
            shot(pg, f'front_games_{w}x{h}')
        c.close()


def invite(br):
    for w, h in [(412, 800), (360, 640), (844, 390)]:
        t = f'invite {w}x{h}'
        c, pg = phone(br, w, h)
        hall(pg)
        pg.wait_for_timeout(800)
        pg.evaluate("document.querySelector('#lobby').classList.remove('offline','alone')")
        r = pg.evaluate("""(()=>{const r=e=>{const b=document.querySelector(e).getBoundingClientRect();return [b.left,b.top,b.width,b.height]};return [r('#lInvite'),r('#lobby .lbar')]})()""")
        (x, y, bw, bh), (lx, ly, lw, lh) = r
        ok(40 <= bw <= 48 and 40 <= bh <= 48, f'{t}: INVITE is a small icon button ({bw:.0f}x{bh:.0f})')
        ok(lw <= 50 and lh <= 50, f'{t}: its bar takes no more room than the button ({lw:.0f}x{lh:.0f})')
        ok(x <= 16 or x + bw >= w - 16, f'{t}: it sits at the side of the screen (x={x:.0f})')
        over = pg.evaluate("""(()=>{const a=document.querySelector('#lInvite').getBoundingClientRect();return ['#lStick','#hubAct','#lChat','#lobby .ltop','#lobby .lparty'].filter(s=>{const e=document.querySelector(s);if(!e)return 0;const b=e.getBoundingClientRect();return b.width&&a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top})})()""")
        ok(not over, f'{t}: it covers no other control {over or ""}')
        hit = pg.evaluate("""(()=>{const e=document.querySelector('#lInvite'),b=e.getBoundingClientRect();return e.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2))})()""")
        ok(hit, f'{t}: a thumb on it hits it')
        shot(pg, f'invite_button_{w}x{h}')
        pg.evaluate("__arcade.lobby.onMsg({t:'invite',from:7,name:'Somebody With A Rather Long Name'})")
        pg.wait_for_timeout(500)
        b = pg.locator('#lInviteBox').bounding_box()
        ok(b and b['width'] <= 290 and b['height'] <= 120, f"{t}: the invite card opens compactly ({b and round(b['width'])}x{b and round(b['height'])})")
        ok(b and b['x'] >= 0 and b['y'] >= 0 and b['x'] + b['width'] <= w and b['y'] + b['height'] <= h, f'{t}: the whole card is on the screen')
        for s in ('#lAccept', '#lDecline'):
            hit = pg.evaluate("""(s)=>{const e=document.querySelector(s),b=e.getBoundingClientRect();return e.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2))}""", s)
            ok(hit, f'{t}: {s} on the card can be pressed')
        shot(pg, f'invite_card_{w}x{h}')
        c.close()


def fullscreen(br):
    c, pg = phone(br)
    FS = '!!document.fullscreenElement'

    def inner(test, what, t=60000):
        """the frame (or the page itself, with no shell) whose address passes test, once it has loaded"""
        for _ in range(t // 200):
            for f in pg.frames[::-1]:
                try:
                    if test(f.url) and f.evaluate("document.readyState==='complete'") and (f != pg.main_frame or not pg.evaluate('!!window.__arcShell')):
                        return f
                except Exception:
                    pass
            pg.wait_for_timeout(200)
        ok(False, f'fullscreen: {what}; frames: {[f.url for f in pg.frames]}')
        raise StopIteration

    is_hall = lambda u: re.search(r'/arcade/(\?[^/]*)?$', u)

    def in_hall(what):
        f = inner(is_hall, what); f.wait_for_function(READY, timeout=60000); return f

    def play(f, gid):
        f.evaluate("""(id)=>import('../arcade/places.js').then(m=>{const s=m.PLACED.find(s=>s.cab.id===id);__arcade.lobby.place(s.front.x,s.front.z,Math.PI)})""", gid)
        f.wait_for_function(f"__arcade.near==='{gid}'", timeout=10000)
        pg.wait_for_timeout(400)
        f.locator('#hubAct').tap()

    try:
        pg.goto(BASE + 'arcade/?offline&shell')
        f = in_hall('the arcade opens')
        ok(not pg.evaluate(FS), 'fullscreen: not full screen before any tap (a browser needs one)')
        pg.wait_for_timeout(800)
        pg.touchscreen.tap(396, 300)   # the bare wall right of the featured cabinet: no button, no machine (the middle of the screen plays it)
        pg.wait_for_timeout(1200)
        ok(pg.evaluate(FS), 'fullscreen: the first tap anywhere in the hall enters full screen')
        play(f, '2048')
        g = inner(lambda u: 'play.html' in u and 'g=2048' in u, '2048 opens')
        pg.wait_for_timeout(1500)
        ok(pg.evaluate(FS), 'fullscreen: still full screen after arcade -> 2048')
        ok(not any(is_hall(x.url) and (x != pg.main_frame or not pg.evaluate('!!window.__arcShell')) for x in pg.frames), 'fullscreen: the 3D hall is unloaded while the game runs')
        ok(pg.evaluate("!window.__arcade"), 'fullscreen: the outer page holds no renderer of its own')
        pg.evaluate('history.back()')
        f = in_hall('phone Back returns to the hall')
        pg.wait_for_timeout(800)
        ok(pg.evaluate(FS), 'fullscreen: still full screen after phone Back to the arcade')
        play(f, 'dragrace')
        g = inner(lambda u: 'play.html' in u and 'g=dragrace' in u, 'a second game opens')
        pg.wait_for_timeout(1500)
        ok(pg.evaluate(FS), 'fullscreen: still full screen in another game')
        g.evaluate("document.querySelector('#arcClose').click()")
        f = in_hall('CLOSE returns to the hall')
        f.wait_for_function("__arcade.near==='dragrace'", timeout=15000)
        ok(pg.evaluate(FS), 'fullscreen: still full screen after CLOSE, standing at that machine')
        play(f, 'bossripper')
        inner(lambda u: '/void-titan/' in u, 'Boss Ripper opens')
        pg.wait_for_timeout(1500)
        ok(pg.evaluate(FS), 'fullscreen: still full screen in Boss Ripper (its own page)')
        pg.evaluate('history.back()')
        f = in_hall('phone Back from Boss Ripper')
        pg.wait_for_timeout(800)
        ok(pg.evaluate(FS), 'fullscreen: still full screen after Back from Boss Ripper')
        # left by mistake: the next tap anywhere, a game's page included, goes back in
        play(f, '2048')
        g = inner(lambda u: 'play.html' in u and 'g=2048' in u, '2048 again')
        pg.evaluate('document.exitFullscreen()'); pg.wait_for_timeout(1500)
        pg.touchscreen.tap(206, 700); pg.wait_for_timeout(1200)
        ok(pg.evaluate(FS), 'fullscreen: after leaving full screen, a tap inside a game enters it again')
        g = inner(lambda u: 'play.html' in u and 'g=2048' in u, '2048 still')
        g.evaluate("document.querySelector('#arcClose').click()")
        f = in_hall('CLOSE again')
        f.evaluate("document.querySelector('#home').click()")
        pg.wait_for_url(BASE, timeout=15000)
        ok(pg.url == BASE and len(pg.frames) == 1, 'fullscreen: "All projects" leaves the shell for the front page, not the front page inside it')
        pg.goto(BASE + 'arcade/?offline&shell&at=tidewall')
        f = in_hall('deep link'); f.wait_for_function("__arcade.near==='tidewall'", timeout=15000)
        ok(True, 'fullscreen: ?at=<id> still stands you at that machine')
        pg.goto(BASE + 'arcade/?offline&shell&room=ABCD')
        inner(lambda u: '/void-titan/' in u and 'room=ABCD' in u, 'a room invite')
        ok(True, 'fullscreen: a room invite still opens that room')
    except StopIteration:
        pass
    except Exception as e:
        ok(False, 'fullscreen: ' + str(e)[:400])
    c.close()


def broken(br):
    for w, h in SIZES:
        t = f'broken {w}x{h}'
        c, pg = phone(br, w, h)
        hall(pg)
        s = pg.evaluate("""import('../arcade/places.js').then(m=>{const all=m.PLACED,s=all.find(s=>s.cab.id==='starfighter');return {broken:!!s.cab.broken,front:s.front,others:all.filter(s=>s.cab.broken).map(s=>s.cab.id),side:all.filter(o=>!o.cab.broken&&o.z>=s.z).length}})""")
        ok(s['broken'] and s['others'] == ['starfighter'], f'{t}: Star Fighter alone is marked broken (Broke Astro Miner is not)')
        ok(s['side'] == 0, f'{t}: its machine stands apart from the row, at the side by the door')
        ok(pg.evaluate("(__arcade.hall.screens.find(s=>s.id==='starfighter')||{}).dim===true"), f'{t}: its machine is dimmed')
        pg.evaluate(f"__arcade.lobby.place({s['front']['x']},{s['front']['z']},1.57)")
        pg.wait_for_function("__arcade.near==='starfighter'", timeout=10000)
        txt = pg.locator('#hubAct').inner_text().upper()
        ok('PC ONLY' in txt and 'PLAY' not in txt, f'{t}: at the machine the button says PC only ({txt!r})')
        shot(pg, f'broken_hall_{w}x{h}')
        url = pg.url
        pg.locator('#hubAct').tap(); pg.wait_for_timeout(1500)
        ok(pg.url == url, f'{t}: pressing it launches nothing')
        pg.locator('#hubGames').tap(); pg.wait_for_timeout(400)
        g = pg.evaluate("""(()=>({main:[...document.querySelectorAll('#amList button')].map(b=>b.dataset.cab),head:document.querySelector('#amBrokenHead')?.textContent||'',broken:[...document.querySelectorAll('#amBroken button')].map(b=>b.dataset.cab)}))()""")
        ok('starfighter' not in g['main'] and 'emberreach' in g['main'], f'{t}: the GAMES list leaves it out of the main games')
        ok(g['broken'] == ['starfighter'] and 'out of order' in g['head'].lower() and 'pc only' in g['head'].lower(), f'{t}: the GAMES list has it under "Out of order, PC only"')
        if pg.locator('#amBroken').count():
            pg.locator('#amBroken').scroll_into_view_if_needed()
            shot(pg, f'broken_list_{w}x{h}')
        pg.goto(BASE + 'arcade/play.html?g=starfighter'); pg.wait_for_timeout(2500)
        ok(pg.evaluate("!document.querySelector('iframe') && /PC only/i.test(document.body.innerText)"), f'{t}: its play link on a phone says PC only and loads nothing')
        c.close()
    c = br.new_context(viewport={'width': 1280, 'height': 720}); pg = c.new_page()
    pg.route(re.compile(r'https://rj45thompson.github.io/.*'), lambda r: r.fulfill(body='<!doctype html>stub'))
    pg.goto(BASE + 'arcade/play.html?g=starfighter')
    try:
        pg.wait_for_selector('#arcGame iframe', state='attached', timeout=10000); ok(True, 'broken: on a PC it still plays')
    except Exception:
        ok(False, 'broken: on a PC it still plays')
    pg.goto(BASE)
    r = pg.evaluate("""(()=>{const s=document.querySelector('#broken');return {head:s?.querySelector('h2,h3')?.textContent||'',has:!!s?.querySelector('#starfighter'),inMain:!!document.querySelector('#games .cards #starfighter'),menu:[...document.querySelectorAll('#tree li.gr[data-sec=broken] li.leaf a.row')].map(a=>a.textContent.trim()),games:[...document.querySelectorAll('#tree li.gr[data-sec=games] li.leaf a.row')].map(a=>a.textContent.trim())}})()""")
    ok('broken games' in r['head'].lower() and r['has'] and not r['inMain'], 'broken: the front page has Star Fighter under "Broken games"')
    ok(r['menu'] == ['Star Fighter'] and 'Star Fighter' not in r['games'], 'broken: the side menu lists it under Broken games, not Games')
    c.close()


with sync_playwright() as p:
    br = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    for part in PARTS:
        print(f'--- {part}', flush=True)
        try:
            globals()[part](br)
        except Exception as e:
            ok(False, f'{part}: {str(e)[:500]}')
    br.close()

print(f'FAIL lobby five ({len(bad)})' if bad else 'ok   lobby five: all checks')
sys.exit(1 if bad else 0)
