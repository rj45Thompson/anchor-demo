# Smashed TV HUD round: room name said once (big screen only), hp pips agree with lives text, plate-image room label + boss bar,
# label clear of the enemy doors, 4-seat camera keeps every seat and the boss in frame. FRAMES=before|after tag and ROOT override make before/after pictures.
import sys,os,threading,functools,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
TAG=os.environ.get('TAG','after');ROOT2=os.environ.get('ROOT2',ROOT);CHECK=TAG=='after'
bad=[]
def ok(n,g,i=''):
    if not CHECK: return
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
for _ in range(900):
    try: os.mkdir(LOCK);break
    except FileExistsError: time.sleep(1)
srv=S(('127.0.0.1',0),functools.partial(H,directory=ROOT2));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/"
os.makedirs(SHOTS,exist_ok=True)
def wait_foes(pg,pred,n=60):
    for _ in range(n):
        if pg.evaluate(pred):return True
        pg.wait_for_timeout(1000)
    return False
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    def page(w,h,touch=False):
        c=b.new_context(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch)
        pg=c.new_page();pg.set_default_navigation_timeout(150000);pg.on('pageerror',lambda e:print('PAGEERR',str(e)[:150]))
        pg.goto(URL);pg.wait_for_function('window.__swarm',timeout=90000);pg.wait_for_timeout(2000);return pg
    def room(pg,mode,r,pred):
        pg.evaluate(f"(()=>{{const s=__swarm;s.pickMode('{mode}');s.clearField();s.room={r};s.startRoom()}})()")
        wait_foes(pg,pred);pg.evaluate("__swarm.players.forEach(p=>{p.inv=1e9;p.lives=5})");pg.wait_for_timeout(3000)
    PRE=lambda: "__swarm.foes.filter(f=>f.kind==='grunt').length>=4"
    BOSS="!!__swarm.foes.find(f=>f.boss)"
    # 915x412 phone, boss room
    ph=page(915,412,True);ph.evaluate("__swarm.pickMode('rush')");ph.tap('#go');ph.wait_for_timeout(2500)
    room(ph,'rush',0,BOSS);ph.evaluate("__swarm.players.forEach(p=>{p.inv=1e9})")
    ph.screenshot(path=f'{SHOTS}/smashed-r2-{TAG}-915x412-boss.png')
    if CHECK:
        say=ph.evaluate("document.querySelector('#say').textContent");ok('room name not repeated over the floor',say!='THE CHAMPION',say)
        r=ph.evaluate("(()=>{const e=document.querySelector('#room').getBoundingClientRect();return [e.top,e.bottom,e.left,e.right,innerHeight]})()")
        ok('room label is a top strip, clear of the bottom-left doors',r[1]<90,r)
        st=ph.evaluate("(()=>{const q=(s)=>getComputedStyle(document.querySelector(s));return [q('#room').borderImageSource,q('#bossHp').borderImageSource,q('#bossHp i').backgroundImage,q('#bossHp').backgroundImage]})()")
        ok('room label + boss bar are image plates (no gradients)',all('ui/' in x for x in st[:3]) and 'gradient' not in ' '.join(st),st)
    # desktop
    pg=page(1280,720);pg.evaluate("__swarm.pickMode('rush')");pg.click('#go');pg.wait_for_timeout(2000)
    room(pg,'rush',0,BOSS);pg.screenshot(path=f'{SHOTS}/smashed-r2-{TAG}-1280x720-solo-boss.png')
    room(pg,'campaign',1,PRE());pg.screenshot(path=f'{SHOTS}/smashed-r2-{TAG}-1280x720-solo-crowd.png')
    if CHECK:
        h=pg.evaluate("[...document.querySelectorAll('#hud div')].map(e=>e.innerHTML)[0]")
        import re
        lives=int(re.search(r'lives (\d+)',h).group(1));pips=h.count('class="pip');on=h.count('pip on')
        hits=pg.evaluate("__swarm.players[0].hits");ok('hp pips: no heart glyphs, one pip per hit, filled = hits left',('♥' not in h) and on==hits and pips>=hits,(lives,pips,on,hits))
    for d in (1,2,3): pg.evaluate(f"__swarm.join({d})")
    room(pg,'campaign',1,PRE());pg.screenshot(path=f'{SHOTS}/smashed-r2-{TAG}-1280x720-4seats-crowd.png')
    room(pg,'rush',0,BOSS)
    # spread the seats out and look
    pg.evaluate("(()=>{const s=__swarm,P=s.players;[[-9,6],[9,6],[-9,-4],[9,-4]].forEach(([x,z],i)=>{P[i].x=x;P[i].z=z})})()");pg.wait_for_timeout(2500)
    pg.screenshot(path=f'{SHOTS}/smashed-r2-{TAG}-1280x720-4seats-boss.png')
    if CHECK:
        inf=pg.evaluate("""(()=>{const s=__swarm,c=s.cam,T=s.T,pts=s.players.filter(p=>p.alive&&p.dev!==null).map(p=>[p.x,0,p.z]);const f=s.foes.find(f=>f.boss);if(f)pts.push([f.x,1.5,f.z]);
          c.updateMatrixWorld(true);const out=pts.filter(q=>{const v=new T.Vector3(...q).project(c);return Math.abs(v.x)>.97||Math.abs(v.y)>.97});return [pts.length,out.length]})()""")
        ok('4 seats spread to the corners + boss all in frame',inf[1]==0 and inf[0]>=5,inf)
    pg.evaluate("(()=>{const s=__swarm;s.players.forEach((p,i)=>{p.x=(i-1.5)*1.2;p.z=2})})()");pg.wait_for_timeout(3500)
    pg.screenshot(path=f'{SHOTS}/smashed-r2-{TAG}-1280x720-4seats-huddle.png')
    if CHECK:
        d=pg.evaluate("(()=>{const c=__swarm.cam.position;return Math.hypot(c.x,c.y,c.z)})()");ok('huddled 4 seats: camera comes in close',d<24,round(d,1))
    b.close()
finally:
    srv.shutdown()
    try: os.rmdir(LOCK)
    except OSError: pass
if bad: print('FAILED',bad);sys.exit(1)
print('PASS hud round 2' if CHECK else 'frames saved')
