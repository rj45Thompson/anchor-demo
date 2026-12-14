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
        town(); pg.evaluate("(()=>{for(const c of document.querySelectorAll('.card'))c.hidden=c.id!=='end';document.querySelector('#endT').textContent='VICTORY';document.querySelector('#endS').innerHTML='Run complete. '.repeat(8)+'<br>'+['Champion','Knight','Seraph','Sovereign','Vharaxis','Colossus'].map(n=>'<span class=\"chip\">'+n+' 1:23</span><br>').join('')})()"); pg.wait_for_timeout(600)
        r = pg.evaluate("Math.round(document.querySelector('#bLeave').getBoundingClientRect().bottom)"); b.close(); done(r <= 390, f'BACK TO TOWN ends at {r} px on a 390 px screen')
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
    done(False, 'no check named ' + WHAT)
