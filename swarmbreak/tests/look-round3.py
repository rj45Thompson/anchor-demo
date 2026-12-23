# player ring + marker show through a pile of enemies, fonts on the room plate, the quick top-strip popup, prize labels clear of their icons
import sys,os,io,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _h import *
from PIL import Image
import contextlib,threading,functools
import _h
@contextlib.contextmanager
def game(w,h):   # own context: the page needs a live frame loop (the shared helper's bare page can sit throttled)
    _h.acquire() if '_h' in dir() else __import__('_h').acquire()
    srv=_h.S(('127.0.0.1',0),functools.partial(_h.H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
    try:
        with _h.sync_playwright() as p:
            b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
            pg=b.new_context(viewport={'width':w,'height':h}).new_page();pg.set_default_navigation_timeout(150000)
            pg.on('pageerror',lambda e:print('PAGEERR',str(e)[:200]))
            pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/");pg.wait_for_function('window.__swarm',timeout=90000);pg.wait_for_timeout(1500)
            yield pg;b.close()
    finally:
        srv.shutdown()
        __import__('_h').release()
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
PIX="""()=>{const s=__swarm,T=s.T,c=s.cam,p=s.players[0];c.updateMatrixWorld(true);
 const q=(x,y,z)=>{const v=new T.Vector3(x,y,z).project(c);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]};
 return {ring:q(p.x+.74,.04,p.z),mark:q(p.x,3.05,p.z)}}"""
def blue(px): r,g,b=px[:3];return b>150 and b>r+70
for w,h in ((1280,720),(915,412)):
  with game(w,h) as pg:
    pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
    for _ in range(60):
        if pg.evaluate("['brute','gunner','grunt'].every(k=>__swarm.pool(k).length>0)"):break
        pg.wait_for_timeout(1000)
    pg.evaluate("(()=>{const s=__swarm;s.clearField();s.room=1;s.startRoom();s.queue.length=0;const p=s.players[0];p.x=0;p.z=0;p.inv=1e9;p.lives=9;p.hits=99;for(let i=0;i<20;i++)s.addFoe(['brute','gunner','grunt','grunt'][i%4],s.DOORS[i%4])})()")
    pg.wait_for_timeout(2500)
    pg.evaluate("(()=>{const s=__swarm,p=s.players[0];p.x=0;p.z=0;p.inv=1e9;p.hits=99;s.foes.forEach((f,i)=>{if(f.boss)return;f.hp=1e9;const a=i*2.4;f.x=Math.cos(a)*.7;f.z=Math.sin(a)*.7+.5;f.k={...f.k,speed:0}})})()")
    pg.wait_for_timeout(800)
    pt=pg.evaluate(PIX);img=Image.open(io.BytesIO(pg.screenshot())).convert('RGB')
    def best(xy):   # strongest blue within 6 px: the ring is thin
        bx=0
        for dx in range(-6,7):
            for dy in range(-6,7):
                x,y=int(xy[0])+dx,int(xy[1])+dy
                if 0<=x<img.width and 0<=y<img.height:
                    px=img.getpixel((x,y));sc=px[2]-px[0]
                    if sc>bx:bx=sc;bp=px
        return bp if bx else (0,0,0)
    pr=best(pt['ring']);pm=best(pt['mark'])
    ok(f'{w}x{h}: player ring visible through the pile',blue(pr),pr)
    under=pg.evaluate("(p=>[...document.querySelectorAll('#hud div,#room')].some(e=>{const r=e.getBoundingClientRect();return p[0]>=r.left&&p[0]<=r.right&&p[1]>=r.top-8&&p[1]<=r.bottom+8}))",pt['mark'])
    ok(f'{w}x{h}: player marker visible above the head (or under a HUD plate: the P1 tag and rings carry it)',blue(pm) or under,(pm,under))
    img.save(SHOTS+f'/smashed-ring-{w}x{h}.png')
    if w==1280:
        f=pg.evaluate("(()=>{const q=(s)=>getComputedStyle(document.querySelector(s));return [q('#room').fontFamily,q('#room').fontStyle,q('#say').top]})()")
        ok('room plate uses the display font (italic Chakra Petch), not the serif',('Chakra' in f[0]) and f[1]=='italic' and 'Cinzel' not in f[0],f)
        ok('popup sits in the top strip',float(f[2][:-2])<140,f[2])
        pg.evaluate("window.__t0=performance.now();__swarm.say('JACKPOT!  +$10,000',3);window.__fade=null;let seen=false;const f=()=>{const o=getComputedStyle(document.querySelector('#say')).opacity;if(+o>.5)seen=true;if(seen&&+o<.05&&window.__fade===null)window.__fade=performance.now()-window.__t0;else requestAnimationFrame(f)};requestAnimationFrame(f)")
        pg.wait_for_function("window.__fade!==null",timeout=8000);dt=pg.evaluate("window.__fade")/1000
        ok('popup fades within ~1.7 s even when asked for 3 s',dt<2.1,round(dt,2))
        lab=pg.evaluate("""(async()=>{const s=__swarm,m=await import('/swarmbreak/prizes.js'),out={};s.room=0;for(const e of m.PRIZE_LIST.slice(0,12)){window.__pv=window.__pv||{};window.__pv[e[0]]=e[2];const k=e[0],it=s.addItem(k,e[2]||5000,0,0);let r=null;it.g.traverse(c=>{if(c.isSprite&&c.scale.x>2.5&&c.scale.y<.7)r=c});out[k]=r?r.position.y:null}return out})()""")
        PRIZE_VALUE=list(pg.evaluate('window.__pv').items())
        ok('names only for the expensive prizes (>= 10,000), above/below their icons; cheap ones carry none',all((v is None) if (dict(PRIZE_VALUE).get(k,0)<10000) else (v is not None and (v>=.8 or v<=-.7)) for k,v in lab.items()),lab)
if bad: print('FAILED',bad);sys.exit(1)
print('PASS look round 3')
