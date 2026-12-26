"""
Hero ghost check: four heroes in four facings (front, side, away, other side) and in a run, a stunned foe beside each and one foe truly in front of hero 1. Each frame is taken twice: stencil ON (the ghost skips the hero's own pixels) and OFF (GreaterDepth only), so the patches on the free hero show in the OFF still and not in the ON one. Prints how many pixels differ between the two inside each hero's box.
Files: SHOTS/smashed-ghost-<LABEL>-<facing|run>-<on|off>-WxH.png and -crop.png (3x crop of the four heroes). env LABEL, FMTS.
"""
import sys,os,threading,functools,io
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
from PIL import Image, ImageChops
LABEL=os.environ.get('LABEL','stencil');FM=[tuple(int(x) for x in f.split('x')) for f in os.environ.get('FMTS','844x390,1280x720').split(',')]
_h.acquire('swarmbreak ghost-stills.py',6)
srv=S(('127.0.0.1',0),functools.partial(H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/?test=1"
SETUP="""()=>{const s=__swarm;s.hookOff();s.start();for(let d=1;d<4;d++)s.join(d);s.setDifficulty('easy');s.resetFx();s.clearField();s.room=0;s.startRoom();s.queue.length=0;s.foes.length=0;
 s.players.forEach((p,i)=>{p.alive=true;p.inv=1e9;p.lives=9;p.dev=p.dev||'keys'});
 for(let i=0;i<4;i++){s.addFoe('grunt',s.DOORS[0]);const f=s.foes[s.foes.length-1];f.stun=1e9;f.hp=99}
 return s.foes.length}"""
POSE="""(mode)=>{const s=__swarm,F=[Math.PI,Math.PI/2,0,-Math.PI/2];
 const put=(t)=>{s.players.forEach((p,i)=>{p.x=(i-1.5)*4.2+(mode==='run'?((t*.25)%3-1.5)*0:0);p.z=1;p.f=mode==='run'?[Math.PI/2,-Math.PI/2,Math.PI*.75,Math.PI*.25][i]:F[i];if(mode==='run'){p.x+=((t%12)-6)*.12*(i%2?-1:1)}});
  s.foes.forEach((f,j)=>{f.x=(j-1.5)*4.2+2.1;f.z=j===0?3.4:2.6;f.stun=1e9});const h=s.players;s.foes[0].x=h[0].x+.25;s.foes[0].z=h[0].z+.8;s.foes[1].x=h[1].x-.2;s.foes[1].z=h[1].z+1.3};
 for(let k=0;k<24;k++){put(k);s.step(1/30,30)}put(24);s.frame(1/60,true);return true}"""
GH="""(on)=>{const s=__swarm;s.players.forEach(p=>p.a.ghost.forEach(g=>{g.material.stencilWrite=on;g.material.needsUpdate=true}));s.frame(1/60,true);return true}"""
def shot(pg): return Image.open(io.BytesIO(pg.screenshot())).convert('RGB')
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    for w,h in FM:
        pg=b.new_context(viewport={'width':w,'height':h}).new_page();pg.set_default_navigation_timeout(120000)
        pg.goto(URL);pg.wait_for_function('window.__swarm&&window.__smashed',timeout=90000);pg.wait_for_timeout(1500)
        pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000);pg.wait_for_timeout(5000);pg.wait_for_function('__swarm.fxReady',timeout=90000)
        pg.evaluate(SETUP)
        for mode in ('facing','run'):
            pg.evaluate(POSE,mode);pg.wait_for_timeout(250)
            ims={}
            for on in (True,False):
                pg.evaluate(GH,on);pg.wait_for_timeout(200);im=shot(pg);ims[on]=im;t='on' if on else 'off'
                im.save(SHOTS+f'/smashed-ghost-{LABEL}-{mode}-{t}-{w}x{h}.png')
                cx,cy=w//2,int(h*.52);cw,ch=w//2,h//2;im.crop((cx-cw//2,cy-ch//2,cx+cw//2,cy+ch//2)).resize((cw*3,ch*3),Image.LANCZOS).save(SHOTS+f'/smashed-ghost-{LABEL}-{mode}-{t}-{w}x{h}-crop.png')
            d=ImageChops.difference(ims[True],ims[False]).convert('L').point(lambda v:255 if v>20 else 0);print(f"{w}x{h} {mode}: pixels that differ stencil ON vs OFF: {sum(1 for v in d.getdata() if v)}",flush=True)
        pg.close()
    b.close()
finally:
    srv.shutdown();_h.release()
