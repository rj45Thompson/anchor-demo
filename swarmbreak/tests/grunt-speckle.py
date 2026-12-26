"""
Where do the speckles on a grunt come from? One stunned grunt, 3x crop of it, same frame, with one thing switched off at a time: baseline, normal map off, environment light off, map (texture) off, rim light off (via uRim). Prints the mean absolute pixel change inside the crop per variant (the bigger the change, the more that thing makes the speckles) and a high-frequency measure (mean abs difference between neighbouring pixels).
Files: SHOTS/smashed-speckle-<variant>-WxH-crop.png. env FMTS.
"""
import sys,os,threading,functools,io
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
from PIL import Image, ImageChops, ImageStat
FM=[tuple(int(x) for x in f.split('x')) for f in os.environ.get('FMTS','844x390,1280x720').split(',')]
_h.acquire('swarmbreak grunt-speckle.py',6)
srv=S(('127.0.0.1',0),functools.partial(H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/?test=1"
GRUNT="""()=>{const s=__swarm;s.hookOff();s.start();s.setDifficulty('easy');s.resetFx();s.clearField();s.room=0;s.startRoom();s.queue.length=0;s.foes.length=0;const P=s.players[0];P.alive=true;P.inv=1e9;P.x=-8;P.z=5;
 s.addFoe('grunt',s.DOORS[0]);const f=s.foes[s.foes.length-1];f.x=0;f.z=2;f.stun=1e9;f.hp=99;for(let k=0;k<10;k++){f.x=0;f.z=2;s.step(1/30,30)}s.frame(1/60,true);
 const v=s.cam.position.clone().set(0,1.1,2).project(s.cam);
 const mats=[];f.a.g.traverse(o=>{if(o.isMesh)[].concat(o.material).forEach(m=>mats.push(m))});window.__gm=mats;
 return {nx:(v.x+1)/2,ny:(1-v.y)/2,n:mats.length,maps:mats.map(m=>[!!m.map,!!m.normalMap,m.envMapIntensity,m.metalness,m.roughness,m.map?m.map.image&&m.map.image.width:0,m.map?m.map.generateMipmaps:0,m.map?m.map.anisotropy:0])}}"""
VAR={'base':"()=>{}",
 'nonormal':"()=>{__gm.forEach(m=>{m.__n=m.normalMap;m.normalMap=null;m.needsUpdate=true})}",
 'noenv':"()=>{__gm.forEach(m=>{m.normalMap=m.__n||null;m.__e=m.envMapIntensity;m.envMapIntensity=0;m.needsUpdate=true})}",
 'nomap':"()=>{__gm.forEach(m=>{m.envMapIntensity=m.__e;m.__m=m.map;m.map=null;m.needsUpdate=true})}",
 'aniso':"()=>{__gm.forEach(m=>{m.map=m.__m;if(m.map){m.map.anisotropy=8;m.map.needsUpdate=true}m.needsUpdate=true})}"}
def hf(im):
    g=im.convert('L');a=g.load();t=0;n=0
    for y in range(g.height-1):
        for x in range(g.width-1):
            t+=abs(a[x,y]-a[x+1,y])+abs(a[x,y]-a[x,y+1]);n+=2
    return t/n
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    for w,h in FM:
        pg=b.new_context(viewport={'width':w,'height':h}).new_page();pg.set_default_navigation_timeout(120000)
        pg.goto(URL);pg.wait_for_function('window.__swarm&&window.__smashed',timeout=90000);pg.wait_for_timeout(1500)
        pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
        for _ in range(60):
            if pg.evaluate("__swarm.pool('grunt').length>0"):break
            pg.wait_for_timeout(1000)
        pg.wait_for_timeout(3000);pg.wait_for_function('__swarm.fxReady',timeout=90000)
        r=pg.evaluate(GRUNT);print(w,h,r['n'],'materials (map,normal,env,metal,rough,texw,mips,aniso):',r['maps'],flush=True)
        cx,cy=int(r['nx']*w),int(r['ny']*h);cw,ch=max(60,w//9),max(80,h//4);base=None
        for k,js in VAR.items():
            pg.evaluate(js);pg.evaluate("__swarm.frame(1/60,true)");pg.wait_for_timeout(250)
            im=Image.open(io.BytesIO(pg.screenshot())).convert('RGB').crop((cx-cw//2,cy-ch//2,cx+cw//2,cy+ch//2))
            im.resize((im.width*3,im.height*3),Image.LANCZOS).save(SHOTS+f'/smashed-speckle-{k}-{w}x{h}-crop.png')
            if base is None: base=im
            print(f"{w}x{h} {k}: mean change vs base {sum(ImageStat.Stat(ImageChops.difference(im,base)).mean)/3:.2f}  neighbour-pixel contrast {hf(im):.2f}",flush=True)
        pg.close()
    b.close()
finally:
    srv.shutdown();_h.release()
