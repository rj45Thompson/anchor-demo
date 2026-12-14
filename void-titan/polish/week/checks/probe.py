# one check per queue item: python probe.py <id>. Exit 0 only when the complaint is gone.
import http.server, socketserver, threading, functools, pathlib, subprocess, sys
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[4]; GAME = ROOT / 'void-titan'; WHAT = sys.argv[1]
def done(good, msg): sys.stdout.reconfigure(errors='replace'); print(('ok   ' if good else 'FAIL ') + msg); sys.exit(0 if good else 1)
if WHAT == 'gold-upside-down':
    line = next(l for l in (GAME / 'betsui.js').read_text(encoding='utf8').splitlines() if "className = 'dropgot'" in l)
    done('d.el.style.transform' not in line, 'the collected label no longer copies the spinning transform')
if WHAT == 'too-far-stack':
    js = "import {newState,addHero,pickBoss,step} from './sim.js';const DT=1/60;const S=newState(),h=addHero(S,{ch:0});pickBoss(S,'champion');for(let i=0;i<900;i++)step(S,DT,{});let n=0;h.x=18;for(let i=0;i<120;i++){const on=i%8<4;step(S,DT,{[h.id]:{l:false,r:false,a:false,pc:{a:Math.floor(i/8)+1}}});n+=S.fx.filter(e=>e.includes('too far')).length;S.fx.length=0;h.x=18}console.log(n)"
    r = subprocess.run(['node', '--input-type=module', '-e', js], cwd=GAME, capture_output=True, text=True); n = int(r.stdout.strip() or -1)
    done(0 <= n <= 2, f'"too far" messages in 2 s of swinging out of reach: {n} (want 1 or 2){r.stderr[-300:]}')
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass
socketserver.ThreadingTCPServer.daemon_threads = True
srv = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_address[1]}'
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': 844, 'height': 390}, has_touch=True, is_mobile=True)
    if WHAT == 'juke-error':
        pg.goto(BASE + '/jukebox/'); pg.wait_for_timeout(14000); t = pg.inner_text('body'); b.close()
        done('.cpp' not in t and 'Error:' not in t and 'requestDevice' not in t, 'no raw driver error on the Juke Box menu')
    pg.goto(BASE + '/void-titan/?offline'); pg.wait_for_function('window.__sbfHub', timeout=60000); pg.wait_for_timeout(2500)
    def town():
        for _ in range(12):
            if not pg.evaluate("document.querySelector('#lobby').hidden"): break
            pg.keyboard.press('KeyE'); pg.wait_for_timeout(1500)
        pg.wait_for_timeout(2500)
    def station(sid): town(); pg.evaluate(f"__sbfHub.open('{sid}')"); pg.wait_for_timeout(2500)
    def bosses(): station('gate'); pg.click('#bSolo'); pg.wait_for_timeout(2000); pg.click('#bFight'); pg.wait_for_timeout(2500)
    if WHAT == 'boss-count':
        station('notice'); t = pg.inner_text('#profile'); b.close(); done('of 6' not in t and 'of 5' in t, 'the profile counts five bosses like everywhere else')
    if WHAT == 'fight-eater':
        bosses(); seen = []
        for _ in range(7): seen.append(pg.inner_text('#bsFight')); pg.keyboard.press('ArrowRight'); pg.wait_for_timeout(500)
        b.close(); done(not any('EATER' in s for s in seen), f'boss buttons read {sorted(set(seen))}')
    if WHAT == 'hero-third-ability':
        station('mirror'); worst = 0
        for _ in range(6):
            worst = max(worst, pg.evaluate("(()=>{const s=document.querySelector('#hside'),d=[...document.querySelectorAll('#detail>div')].pop(),a=d.getBoundingClientRect(),z=s.getBoundingClientRect();return Math.round(a.bottom-z.bottom)})()")); pg.keyboard.press('ArrowRight'); pg.wait_for_timeout(600)
        b.close(); done(worst <= 1, f'the third ability sticks out of the hero card by {worst} px')
    if WHAT == 'final-win-phone':
        # the real end of a run: five bosses already beaten, then the big one falls
        bosses(); pg.evaluate("document.querySelector('#bsFight').click()"); pg.wait_for_timeout(5000)
        ids = pg.evaluate("(async()=>{const m=await import('./sim.js');const S=__sbf.app.S;const others=m.BOSSES.filter(x=>!x.mega).map(x=>x.id);S.done=[...others];m.toSelect(S);m.pickBoss(S,m.BOSSES.find(x=>x.mega).id);return others})()")
        pg.wait_for_timeout(9000); pg.evaluate("(()=>{const b=__sbf.app.S.boss;b.hp=0;b.state='dying';b.st=0})()"); pg.wait_for_timeout(16000)
        r = pg.evaluate("(()=>{const e=document.querySelector('#end');if(e.hidden)return null;return [...e.querySelectorAll('button')].filter(x=>x.offsetParent).map(x=>[x.id,Math.round(x.getBoundingClientRect().bottom)])})()")
        pg.screenshot(path=str(pathlib.Path(__import__('tempfile').gettempdir()) / 'final_win.png'))
        b.close(); done(bool(r) and all(y <= 390 for _, y in r), f'end card buttons (bottom edge, screen 390): {r}')
    if WHAT == 'couch-tutorial':
        station('gate'); pg.evaluate("[...document.querySelectorAll('#hubsheet .hsg:not([hidden]) button')].find(x=>/two players/i.test(x.textContent)).click()")
        for _ in range(4):
            pg.wait_for_timeout(2000)
            vis = pg.evaluate("['#select','#bosssel'].find(s=>!document.querySelector(s).hidden)||''")
            if vis == '#select': pg.evaluate("document.querySelector('#bFight').click()")
            elif vis == '#bosssel': pg.evaluate("document.querySelector('#bsFight').click()")
        pg.wait_for_timeout(6000)
        n = pg.evaluate("(()=>{const t=[...document.querySelectorAll('[id^=tu]')].find(e=>e.querySelector('#tuSkip'));if(!t||t.hidden||getComputedStyle(t).display==='none')return 0;const a=t.getBoundingClientRect();return [...document.querySelectorAll('#controls button,#controls .sp')].filter(e=>e.offsetParent).filter(e=>{const r=e.getBoundingClientRect();return r.left<a.right&&r.right>a.left&&r.top<a.bottom&&r.bottom>a.top}).length})()")
        two = pg.evaluate("document.querySelectorAll('#controls .ctl').length"); b.close(); done(two >= 2 and n == 0, f'two players: {two} control sets, tutorial covers {n} buttons')
    def fight():
        bosses(); pg.evaluate("document.querySelector('#bsFight').click()")
    def rect(sel): return pg.evaluate("s=>{const e=document.querySelector(s);if(!e||e.hidden)return null;const c=getComputedStyle(e);if(c.display==='none'||c.visibility==='hidden'||+c.opacity<.1)return null;const r=e.getBoundingClientRect();return r.width?[r.left,r.top,r.right,r.bottom]:null}", sel)
    def hit(a, z): return bool(a and z and a[0] < z[2] - 2 and a[2] > z[0] + 2 and a[1] < z[3] - 2 and a[3] > z[1] + 2)
    if WHAT == 'intro-card':
        fight(); n = 0; seen = 0
        for _ in range(16):
            pg.wait_for_timeout(250); k = rect('.cinKick'); nm = rect('.cinName')
            if k or nm: seen += 1
            n += hit(k, rect('#team')) + hit(nm, rect('#team'))
        b.close(); done(seen > 0 and n == 0, f'boss name card shown {seen} samples, over the TEAM pips {n} times')
    if WHAT == 'banners':
        fight(); pg.wait_for_timeout(9000); n = 0; seen = 0
        for i in range(40):
            if i % 4 == 0: pg.keyboard.press('KeyJ'); pg.keyboard.press('KeyG')
            if i % 5 == 0: pg.evaluate("(()=>{const S=__sbf.app.S;S.fx.push(['w','TEAM TEST '+Math.random().toFixed(2),'a second banner','co'],['w','EYE BEAM','jump it','tell']);S.heroes.forEach(h=>h.hp=h.maxHp)})()")
            pg.wait_for_timeout(250); w = rect('#warn'); w2 = rect('#warn2'); nm = rect('#bossname'); seen += bool(w or w2)
            n += hit(w, w2) + hit(w, nm) + hit(w2, nm)
        b.close(); done(seen > 3 and n == 0, f'banners seen in {seen} samples, drawn over each other or the boss name {n} times')
    if WHAT == 'two-golds':
        fight(); pg.wait_for_timeout(8000); pg.evaluate("(()=>{const h=__sbf.app.S.heroes[0];h.gold=137})()"); pg.wait_for_timeout(1200)
        pill = pg.evaluate("[...document.querySelectorAll('#coinhud .cpill b')].map(e=>e.textContent)"); plate = pg.evaluate("[...document.querySelectorAll('#party .g')].map(e=>e.textContent)")
        b.close(); done(len(pill) == 1 and plate and pill[0] + 'g' == plate[0], f'coin pill {pill}, hero plate {plate}')
    if WHAT == 'boss-select-phone':
        bosses(); pg.wait_for_timeout(1500); a = rect('#bthumbs'); z = rect('#bsel'); b.close(); done(a and z and not hit(a, z), f'thumbnails {a and [round(v) for v in a]} over the card {z and [round(v) for v in z]}')
    done(False, 'no check named ' + WHAT)
