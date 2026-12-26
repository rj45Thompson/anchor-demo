"""
Foes look: a CROWD OF TEN (4 grunts, 2 sprinters, 2 gunners, 1 brute, 1 drone, stunned, spread over two rows, one hero at the front) and a MASS of 40+ foes. For the crowd of ten, per kind: the silhouette (pixels that change when that kind is hidden): saturation, luminance spread and the EDGE CONTRAST (mean luminance difference across the silhouette border, foe pixels vs the floor behind). Also draw calls and shader programs for one frame of the mass.
Files: SHOTS/smashed-foes-<LABEL>-<ten|mass>-WxH.png (+ -crop 2x for ten). env LABEL, FMTS.
"""
import sys,os,threading,functools,io,colorsys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
from PIL import Image, ImageChops, ImageFilter
LABEL=os.environ.get('LABEL','after');FM=[tuple(int(x) for x in f.split('x')) for f in os.environ.get('FMTS','844x390,1280x720').split(',')]
_h.acquire('swarmbreak foes-crowd.py',8)
srv=S(('127.0.0.1',0),functools.partial(H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/?test=1"
KINDS=['grunt','grunt','grunt','grunt','sprinter','sprinter','gunner','gunner','brute','drone']
SETUP="""(spec)=>{const s=__swarm;s.hookOff();s.start();s.setDifficulty('easy');s.resetFx();s.clearField();s.room=0;s.startRoom();s.queue.length=0;s.foes.length=0;
 const P=s.players[0];P.alive=true;P.inv=1e9;P.lives=9;P.x=0;P.z=5;P.f=Math.PI;
 const pos=[];spec.forEach((k,i)=>{s.addFoe(k,s.DOORS[0]);const f=s.foes[s.foes.length-1];f.stun=1e9;f.hp=999;const per=spec.length>12?8:5,r=Math.floor(i/per),c=i%per;f.__px=(c-(per-1)/2)*(spec.length>12?2.1:3.2)+(r%2)*.9;f.__pz=-3+r*(spec.length>12?2.0:3.6);f.x=f.__px;f.z=f.__pz});
 for(let k=0;k<10;k++){P.x=0;P.z=5;s.foes.forEach(f=>{f.x=f.__px;f.z=f.__pz;f.stun=1e9});s.step(1/30,30)}s.frame(1/60,true);return s.foes.map(f=>f.kind)}"""
HIDE="""(k)=>{const s=__swarm;s.foes.forEach(f=>{if(k==='all'||f.kind===k)f.a.g.visible=false});s.frame(1/60,true);return true}"""
SHOW="""()=>{const s=__swarm;s.foes.forEach(f=>f.a.g.visible=true);s.frame(1/60,true);return true}"""
INFO="""()=>{const r=__swarm.gl;r.info.autoReset=false;r.info.reset();__swarm.frame(1/60,true);const c=r.info.render.calls,t=r.info.render.triangles;r.info.autoReset=true;return [c,t,r.info.programs.length]}"""
def lum(c):
    f=lambda v:(v/255/12.92) if v/255<=.04045 else (((v/255)+.055)/1.055)**2.4
    return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])
def shot(pg): return Image.open(io.BytesIO(pg.screenshot())).convert('RGB')
def stats(A,B):
    d=ImageChops.difference(A,B).convert('L');m=d.point(lambda v:255 if v>28 else 0);er=m.filter(ImageFilter.MinFilter(3));ap=A.load();bp=B.load();mp=m.load();ep=er.load()
    L=[];Sa=[];E=[]
    for y in range(A.height):
        for x in range(A.width):
            if mp[x,y]:
                c=ap[x,y];L.append(lum(c));Sa.append(colorsys.rgb_to_hsv(c[0]/255,c[1]/255,c[2]/255)[1])
                if not ep[x,y]: E.append(abs(lum(c)-lum(bp[x,y])))
    if len(L)<30: return None
    return len(L),sum(L)/len(L),min(L),max(L),sum(Sa)/len(Sa),(sum(E)/len(E) if E else 0)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    for w,h in FM:
        pg=b.new_context(viewport={'width':w,'height':h}).new_page();pg.set_default_navigation_timeout(120000)
        pg.goto(URL);pg.wait_for_function('window.__swarm&&window.__smashed',timeout=90000);pg.wait_for_timeout(1500)
        pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
        for _ in range(120):
            if pg.evaluate("['gunner','brute','grunt','sprinter','drone'].every(k=>__swarm.pool(k).length>0)"):break
            pg.evaluate("__swarm.players.forEach(p=>{p.inv=1e9;p.lives=9})");pg.wait_for_timeout(1000)
        pg.wait_for_timeout(3000);pg.wait_for_function('__swarm.fxReady',timeout=90000)
        pg.evaluate(SETUP,KINDS);pg.wait_for_timeout(300);A=shot(pg);A.save(SHOTS+f'/smashed-foes-{LABEL}-ten-{w}x{h}.png')
        cw,ch=int(w*.7),int(h*.7);A.crop(((w-cw)//2,int(h*.12),(w-cw)//2+cw,int(h*.12)+ch)).resize((cw*2,ch*2),Image.LANCZOS).save(SHOTS+f'/smashed-foes-{LABEL}-ten-{w}x{h}-crop.png')
        bp=pg.evaluate("()=>{const s=__swarm,f=s.foes.find(f=>f.kind==='brute');if(!f)return null;const v=s.cam.position.clone().set(f.x,1.4,f.z).project(s.cam);return [(v.x+1)/2,(1-v.y)/2]}")
        if bp:
            bx,by=int(bp[0]*w),int(bp[1]*h);cw2,ch2=max(70,w//8),max(90,h//4);A.crop((bx-cw2//2,by-ch2//2,bx+cw2//2,by+ch2//2)).resize((cw2*3,ch2*3),Image.LANCZOS).save(SHOTS+f'/smashed-foes-{LABEL}-brute-{w}x{h}-crop.png')
        if os.environ.get('STATS')=='0': pg.close();continue
        for k in ['all','grunt','sprinter','gunner','brute','drone']:
            pg.evaluate(HIDE,k);pg.wait_for_timeout(150);B=shot(pg);pg.evaluate(SHOW);r=stats(A,B)
            print(f"{LABEL} {w}x{h} {k}: "+("none" if not r else f"pixels {r[0]} lum mean {r[1]:.3f} min {r[2]:.3f} max {r[3]:.3f} sat mean {r[4]:.3f} EDGE contrast {r[5]:.3f}"),flush=True)
        mass=(['grunt']*30+['sprinter']*6+['gunner']*8+['brute']*3+['drone']*4+['orb']*2)
        pg.evaluate(SETUP,mass);pg.wait_for_timeout(300);shot(pg).save(SHOTS+f'/smashed-foes-{LABEL}-mass-{w}x{h}.png')
        print(f"{LABEL} {w}x{h} mass of {len(mass)}: draw calls / triangles / programs for one frame:",pg.evaluate(INFO),flush=True)
        pg.close()
    b.close()
finally:
    srv.shutdown();_h.release()
