"""
Phone bugs (844x390 and 667x375, touch device, ?lod=lo): (1) the hit arrow: size on the floor after a hit; (2) crowd and brute stills with the phone models; (3) a SHIELD pickup with a grunt standing next to it, then ON it: the name must hide while a figure is on it. Prints the arrow's size, the pickup name's visibility, and whether the composer targets are multisampled.
Files: SHOTS/smashed-phone-<LABEL>-<hit|crowd|pickup|pickupfoe>-WxH.png (+ -crop 3x for crowd). env LABEL, FMTS.
"""
import sys,os,threading,functools,io
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
from PIL import Image
LABEL=os.environ.get('LABEL','after');FM=[tuple(int(x) for x in f.split('x')) for f in os.environ.get('FMTS','844x390,667x375').split(',')]
_h.acquire('swarmbreak phone-bugs.py',8)
srv=S(('127.0.0.1',0),functools.partial(H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/?test=1&lod=lo"
HIT="""()=>{const s=__swarm,P=s.players[0];s.hookOff();s.start();s.setDifficulty('easy');s.resetFx();s.clearField();s.room=0;s.startRoom();s.queue.length=0;s.foes.length=0;P.alive=true;P.lives=9;P.inv=0;P.hits=3;P.x=0;P.z=1;
 s.addFoe('grunt',s.DOORS[0]);const f=s.foes[0];f.x=.6;f.z=1;f.k={...f.k,speed:0};for(let i=0;i<20&&!(s.hitArrow&&s.hitArrow.visible);i++){s.step(1/60,1)}
 s.frame(1/60,true);const a=s.hitArrow;if(!a)return null;a.geometry.computeBoundingBox();const b=a.geometry.boundingBox;return {vis:a.visible,size:[b.max.x-b.min.x,b.max.y-b.min.y,b.max.z-b.min.z],dist:Math.hypot(a.position.x-P.x,a.position.z-P.z)}}"""
CROWD="""()=>{const s=__swarm,P=s.players[0];s.hookOff();s.start();s.setDifficulty('easy');s.resetFx();s.clearField();s.room=0;s.startRoom();s.queue.length=0;s.foes.length=0;P.alive=true;P.inv=1e9;P.lives=9;P.x=0;P.z=3;
 const K=['grunt','grunt','grunt','grunt','grunt','grunt','brute','sprinter','gunner'];K.forEach((k,i)=>{s.addFoe(k,s.DOORS[0]);const f=s.foes[s.foes.length-1];f.stun=1e9;f.hp=999;f.__px=-6+i*1.5+(i%2)*.4;f.__pz=-1+(i%3)*1.3});
 for(let k=0;k<10;k++){P.x=0;P.z=3;s.foes.forEach(f=>{f.x=f.__px;f.z=f.__pz;f.stun=1e9});s.step(1/30,30)}s.frame(1/60,true);
 const b=s.foes.find(f=>f.kind==='brute');const v=s.cam.position.clone().set(b.x,1.4,b.z).project(s.cam);return [(v.x+1)/2,(1-v.y)/2]}"""
PICK="""(withFoe)=>{const s=__swarm,P=s.players[0];s.hookOff();s.start();s.setDifficulty('easy');s.resetFx();s.clearField();s.room=0;s.startRoom();s.queue.length=0;s.foes.length=0;s.items.length=0;P.alive=true;P.inv=1e9;P.lives=9;P.x=-4;P.z=3;
 s.addItem('SHIELD',0,0,1);if(withFoe){s.addFoe('grunt',s.DOORS[0]);const f=s.foes[0];f.stun=1e9;f.hp=999;f.x=0;f.z=1.2}
 for(let k=0;k<6;k++){P.x=-4;P.z=3;if(withFoe){const f=s.foes[0];f.x=0;f.z=1.2;f.stun=1e9}s.step(1/30,30)}s.frame(1/60,true);const it=s.items[0];const t=it.g.children.find(c=>c.userData.pickTag||c.isSprite);return {tagVisible:t?t.visible:null,pos:t?[t.position.x,t.position.y,t.position.z]:null}}"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    for w,h in FM:
        pg=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,device_scale_factor=2).new_page();pg.set_default_navigation_timeout(120000)
        pg.goto(URL);pg.wait_for_function('window.__swarm&&window.__smashed',timeout=90000);pg.wait_for_timeout(1500)
        pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
        for _ in range(90):
            if pg.evaluate("['gunner','brute','grunt','sprinter'].every(k=>__swarm.pool(k).length>0)"):break
            pg.evaluate("__swarm.players.forEach(p=>{p.inv=1e9;p.lives=9})");pg.wait_for_timeout(1000)
        pg.wait_for_timeout(3000);pg.wait_for_function('__swarm.fxReady',timeout=90000)
        print(w,h,'samples on the scene targets:',pg.evaluate("__swarm.gl.capabilities.maxSamples"),pg.evaluate("(()=>{const c=window.__swarm.composerSamples;return c===undefined?'n/a':c})()"),flush=True)
        r=pg.evaluate(HIT);pg.wait_for_timeout(100);print(w,h,'HIT arrow:',r,flush=True);Image.open(io.BytesIO(pg.screenshot())).save(SHOTS+f'/smashed-phone-{LABEL}-hit-{w}x{h}.png')
        bp=pg.evaluate(CROWD);pg.wait_for_timeout(300);im=Image.open(io.BytesIO(pg.screenshot())).convert('RGB');im.save(SHOTS+f'/smashed-phone-{LABEL}-crowd-{w}x{h}.png')
        iw,ih=im.size;bx,by=int(bp[0]*iw),int(bp[1]*ih);cw,ch=iw//4,ih//2;im.crop((bx-cw//2,by-ch//2,bx+cw//2,by+ch//2)).resize((cw*3//2,ch*3//2),Image.LANCZOS).save(SHOTS+f'/smashed-phone-{LABEL}-crowd-{w}x{h}-crop.png')
        for wf,nm in ((0,'pickup'),(1,'pickupfoe')):
            r=pg.evaluate(PICK,wf);pg.wait_for_timeout(200);print(w,h,nm,r,flush=True);Image.open(io.BytesIO(pg.screenshot())).save(SHOTS+f'/smashed-phone-{LABEL}-{nm}-{w}x{h}.png')
        pg.close()
    b.close()
finally:
    srv.shutdown();_h.release()
