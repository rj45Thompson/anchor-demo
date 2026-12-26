"""
How many DIFFERENT colours does each hero show? Per hero (alone in the room, the ghost has nothing to show through), the silhouette = pixels that change when he is hidden; count the 15-degree hue bins holding >= 3% of the coloured silhouette pixels (saturation >= .2 and value >= .15), and the share of grey/dark pixels. Also a still of a stunned grunt (+3x crop). env LABEL, FMTS.
Files: SHOTS/smashed-hue-<LABEL>-heroes-WxH.png, smashed-hue-<LABEL>-grunt-WxH.png and -crop.png
"""
import sys,os,threading,functools,io,colorsys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
from PIL import Image, ImageChops
LABEL=os.environ.get('LABEL','after');FM=[tuple(int(x) for x in f.split('x')) for f in os.environ.get('FMTS','844x390,1280x720').split(',')]
_h.acquire('swarmbreak hue-bins.py',6)
srv=S(('127.0.0.1',0),functools.partial(H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/?test=1"
HEROES="""()=>{const s=__swarm;s.hookOff();s.start();for(let d=1;d<4;d++)s.join(d);s.setDifficulty('easy');s.resetFx();s.clearField();s.room=0;s.startRoom();s.queue.length=0;s.foes.length=0;
 s.players.forEach((p,i)=>{p.alive=true;p.inv=1e9;p.lives=9;p.dev=p.dev||'keys'});
 for(let k=0;k<12;k++){s.players.forEach((p,i)=>{p.x=(i-1.5)*3.4;p.z=1.5;p.f=Math.PI});s.step(1/30,30)}s.players.forEach(p=>p.a.g.children.forEach(o=>{if(o.renderOrder>=19||o.isSprite||o.isGroup&&!o.isSkinnedMesh&&!o.children.some(c=>c.isSkinnedMesh||c.isBone)){o.visible=false}}));s.frame(1/60,true);return true}"""
HIDE="""([i,on])=>{const s=__swarm;s.players[i].a.g.visible=!on;s.frame(1/60,true);return true}"""
GRUNT="""()=>{const s=__swarm;s.hookOff();s.start();s.setDifficulty('easy');s.resetFx();s.clearField();s.room=0;s.startRoom();s.queue.length=0;s.foes.length=0;const P=s.players[0];P.alive=true;P.inv=1e9;P.x=-6;P.z=4;
 s.addFoe('grunt',s.DOORS[0]);const f=s.foes[s.foes.length-1];f.x=0;f.z=1;f.stun=1e9;f.hp=99;for(let k=0;k<10;k++){f.x=0;f.z=1;s.step(1/30,30)}s.frame(1/60,true);return true}"""
def shot(pg): return Image.open(io.BytesIO(pg.screenshot())).convert('RGB')
def bins(a,b):
    d=ImageChops.difference(a,b).convert('L');px=a.load();dp=d.load();H=[0]*24;col=0;grey=0
    for y in range(a.height):
        for x in range(a.width):
            if dp[x,y]>28:
                r,g,bb=px[x,y];hh,ss,vv=colorsys.rgb_to_hsv(r/255,g/255,bb/255)
                if ss>=.2 and vv>=.15: H[int(hh*24)%24]+=1;col+=1
                else: grey+=1
    n=col+grey
    if col<20: return None
    return sum(1 for v in H if v>=.03*col),col,grey/max(1,n)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    for w,h in FM:
        pg=b.new_context(viewport={'width':w,'height':h}).new_page();pg.set_default_navigation_timeout(120000)
        pg.goto(URL);pg.wait_for_function('window.__swarm&&window.__smashed',timeout=90000);pg.wait_for_timeout(1500)
        pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000);pg.wait_for_timeout(5000);pg.wait_for_function('__swarm.fxReady',timeout=90000)
        pg.evaluate(HEROES);pg.wait_for_timeout(300);A=shot(pg);A.save(SHOTS+f'/smashed-hue-{LABEL}-heroes-{w}x{h}.png')
        for i in range(4):
            pg.evaluate(HIDE,[i,True]);pg.wait_for_timeout(120);B=shot(pg);pg.evaluate(HIDE,[i,False])
            r=bins(A,B);print(f"{LABEL} {w}x{h} HERO {['blue','red','green','yellow'][i]}: "+("none" if not r else f"hue bins >=3%: {r[0]}  coloured px {r[1]}  grey/dark share {r[2]:.2f}"),flush=True)
        pg.evaluate(GRUNT);pg.wait_for_timeout(300);G=shot(pg);G.save(SHOTS+f'/smashed-hue-{LABEL}-grunt-{w}x{h}.png')
        cx,cy=int(w*.5),int(h*.5);cw,ch=w//5,h//4;G.crop((cx-cw//2,cy-ch//2,cx+cw//2,cy+ch//2)).resize((cw*3,ch*3),Image.LANCZOS).save(SHOTS+f'/smashed-hue-{LABEL}-grunt-{w}x{h}-crop.png')
        pg.close()
    b.close()
finally:
    srv.shutdown();_h.release()
