"""
How white/flat are they? Brightness spread and saturation INSIDE the silhouette of (a) the tank under 10 s of steady fire, (b) the four heroes with a foe beside each (so the ghost pass is on), (c) a grunt; the silhouette = the pixels that change when the model is hidden (two stills of the same frame). Prints mean/min/max luminance (Rec.709 of sRGB, 0..1) and mean saturation per what and format; writes the stills.
env LABEL (before|after|tint), FMTS (default 844x390,1280x720)
"""
import sys,os,threading,functools,io,colorsys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
from PIL import Image, ImageChops
LABEL=os.environ.get('LABEL','after');FM=[tuple(int(x) for x in f.split('x')) for f in os.environ.get('FMTS','844x390,1280x720').split(',')]
_h.acquire('swarmbreak silhouette-stats.py',9)
srv=S(('127.0.0.1',0),functools.partial(H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/?test=1"
def lum(c):
    f=lambda v:(v/255/12.92) if v/255<=.04045 else (((v/255)+.055)/1.055)**2.4
    return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])
def stats(a,b):
    A=a.convert('RGB');B=b.convert('RGB');d=ImageChops.difference(A,B).convert('L');px=A.load();dp=d.load();L=[];Sa=[]
    for y in range(A.height):
        for x in range(A.width):
            if dp[x,y]>28:
                c=px[x,y];L.append(lum(c));Sa.append(colorsys.rgb_to_hsv(c[0]/255,c[1]/255,c[2]/255)[1])
    if len(L)<20: return None
    return {'n':len(L),'mean':sum(L)/len(L),'min':min(L),'max':max(L),'sat':sum(Sa)/len(Sa)}
def fmt(s): return 'no silhouette' if not s else f"pixels {s['n']} lum mean {s['mean']:.3f} min {s['min']:.3f} max {s['max']:.3f} sat mean {s['sat']:.3f}"
BOSS="""()=>{const s=__swarm,H=__smashed,P=s.players[0];s.hookOff();s.start();s.setDifficulty('easy');s.resetFx();s.clearField();s.seed(7);s.room=9;s.startRoom();s.queue.length=0;
 P.alive=true;P.inv=1e9;P.lives=9;P.x=0;P.z=2;P.gun=null;H.reset();H.dodge(true,{shoot:true});for(let i=0;i<30;i++){s.foes.forEach(f=>{if(!f.boss)f.hp=0});s.step(1/30,30)}
 const b=s.foes.find(f=>f.boss);return !!b}"""
BOSS_STEP="""()=>{const s=__swarm,P=s.players[0];for(let i=0;i<30;i++){P.inv=1e9;s.foes.forEach(f=>{if(!f.boss)f.hp=0});s.step(1/30,30)}s.frame(1/60,true);return s.foes.some(f=>f.boss)}"""
HIDE="""(on)=>{const s=__swarm;const b=s.foes.find(f=>f.boss);if(b)b.boss.g.visible=!on;s.frame(1/60,true);return !!b}"""
HEROES="""()=>{const s=__swarm;s.hookOff();s.start();for(let d=1;d<4;d++)s.join(d);s.setDifficulty('easy');s.resetFx();s.clearField();s.room=0;s.startRoom();s.queue.length=0;s.foes.length=0;
 s.players.forEach((p,i)=>{p.alive=true;p.inv=1e9;p.lives=9;p.dev=p.dev||'keys';p.x=(i-1.5)*4.2;p.z=1});
 for(let i=0;i<4;i++){s.addFoe('grunt',s.DOORS[0]);const f=s.foes[s.foes.length-1];f.x=(i-1.5)*4.2+2.1;f.z=3.6;f.stun=1e9;f.hp=99}
 for(let k=0;k<10;k++){s.players.forEach((p,i)=>{p.x=(i-1.5)*4.2;p.z=1});s.foes.forEach((f,j)=>{f.x=(j-1.5)*4.2+2.1;f.z=3.6;f.stun=1e9});s.step(1/30,30)}
 s.frame(1/60,true);return true}"""
HERO_HIDE="""([i,on])=>{const s=__swarm;s.players[i].a.g.visible=!on;s.frame(1/60,true);return true}"""
GRUNT="""()=>{const s=__swarm;s.hookOff();s.start();s.setDifficulty('easy');s.resetFx();s.clearField();s.room=0;s.startRoom();s.queue.length=0;s.foes.length=0;const P=s.players[0];P.alive=true;P.inv=1e9;P.x=-6;P.z=4;
 s.addFoe('grunt',s.DOORS[0]);const f=s.foes[s.foes.length-1];f.x=0;f.z=1;f.stun=1e9;f.hp=99;for(let k=0;k<10;k++){f.x=0;f.z=1;s.step(1/30,30)}s.frame(1/60,true);return true}"""
GRUNT_HIDE="""(on)=>{const s=__swarm;const f=s.foes[0];f.a.g.visible=!on;s.frame(1/60,true);return true}"""
def shot(pg):
    return Image.open(io.BytesIO(pg.screenshot())).convert('RGB')
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    for w,h in FM:
        pg=b.new_context(viewport={'width':w,'height':h}).new_page();pg.set_default_navigation_timeout(120000)
        pg.goto(URL);pg.wait_for_function('window.__swarm&&window.__smashed',timeout=90000);pg.wait_for_timeout(1500)
        pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
        for _ in range(120):
            if pg.evaluate("['gunner','brute','grunt','sprinter','mascot','drone'].every(k=>__swarm.pool(k).length>0)&&Object.keys(__swarm.bosses).length>=2"):break
            pg.evaluate("__swarm.players.forEach(p=>{p.inv=1e9;p.lives=9})");pg.wait_for_timeout(1000)
        pg.wait_for_timeout(4000);pg.wait_for_function('__swarm.fxReady',timeout=90000)
        pg.evaluate(BOSS);acc=[]
        for k in range(10):
            ok=pg.evaluate(BOSS_STEP)
            if not ok: break
            pg.wait_for_timeout(120);A=shot(pg);pg.evaluate(HIDE,True);pg.wait_for_timeout(120);B=shot(pg);pg.evaluate(HIDE,False)
            st=stats(A,B)
            if st: acc.append(st)
            if k==4: A.save(SHOTS+f'/smashed-sil-{LABEL}-tank-{w}x{h}.png')
        if acc: print(f"{LABEL} {w}x{h} TANK under steady fire ({len(acc)} samples): lum mean {sum(a['mean'] for a in acc)/len(acc):.3f} min {min(a['min'] for a in acc):.3f} max {max(a['max'] for a in acc):.3f} sat mean {sum(a['sat'] for a in acc)/len(acc):.3f} (per-sample means {[round(a['mean'],2) for a in acc]})",flush=True)
        else: print(f"{LABEL} {w}x{h} TANK: no silhouette (boss gone)",flush=True)
        pg.evaluate(HEROES);pg.wait_for_timeout(300);A=shot(pg);A.save(SHOTS+f'/smashed-sil-{LABEL}-heroes-{w}x{h}.png')
        for i in range(4):
            pg.evaluate(HERO_HIDE,[i,True]);pg.wait_for_timeout(120);B=shot(pg);pg.evaluate(HERO_HIDE,[i,False]);print(f"{LABEL} {w}x{h} HERO {['blue','red','green','yellow'][i]}: {fmt(stats(A,B))}",flush=True)
        pg.evaluate(GRUNT);pg.wait_for_timeout(300);A=shot(pg);A.save(SHOTS+f'/smashed-sil-{LABEL}-grunt-{w}x{h}.png');pg.evaluate(GRUNT_HIDE,True);pg.wait_for_timeout(120);B=shot(pg)
        print(f"{LABEL} {w}x{h} GRUNT: {fmt(stats(A,B))}",flush=True)
        pg.close()
    b.close()
finally:
    srv.shutdown();_h.release()
