"""
The four heroes (blue, red, green, yellow) standing in a row in an empty room, one still per format (+ a 3x crop of the players), for the BEFORE/AFTER of the tint: ROOT of the tree comes from the file location, label from env LABEL.
Files: SHOTS/smashed-hero-<LABEL>-WxH.png and -crop.png
"""
import sys,os,threading,functools,io
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
from PIL import Image
LABEL=os.environ.get('LABEL','after');FM=[tuple(int(x) for x in f.split('x')) for f in os.environ.get('FMTS','844x390,1280x720').split(',')]
_h.acquire('swarmbreak hero-stills.py',6)
srv=S(('127.0.0.1',0),functools.partial(H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/"
JS="""()=>{const s=__swarm;s.hookOff();s.start();for(let d=1;d<4;d++)s.join(d);s.resetFx();s.clearField();s.room=0;s.startRoom();s.queue.length=0;s.foes.length=0;
 s.players.forEach((p,i)=>{p.alive=true;p.inv=1e9;p.lives=9;p.dev=p.dev||'keys';p.x=(i-1.5)*2.4;p.z=1.5});for(let k=0;k<20;k++){s.players.forEach((p,i)=>{p.x=(i-1.5)*2.4;p.z=1.5});s.step(1/30,30)}
 s.frame(1/60,true);return s.players.map(p=>[p.x,p.z])}"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    for w,h in FM:
        pg=b.new_context(viewport={'width':w,'height':h}).new_page();pg.set_default_navigation_timeout(120000)
        pg.goto(URL);pg.wait_for_function('window.__swarm',timeout=90000);pg.wait_for_timeout(1500)
        pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000);pg.wait_for_timeout(6000)
        r=pg.evaluate(JS);pg.wait_for_timeout(400)
        png=pg.screenshot(path=SHOTS+f'/smashed-hero-{LABEL}-{w}x{h}.png');im=Image.open(io.BytesIO(png)).convert('RGB')
        cx,cy=w//2,int(h*.52);cw,ch=w//3,h//3;im.crop((cx-cw//2,cy-ch//2,cx+cw//2,cy+ch//2)).resize((cw*3,ch*3),Image.LANCZOS).save(SHOTS+f'/smashed-hero-{LABEL}-{w}x{h}-crop.png');print(w,h,r,flush=True)
        pg.close()
    b.close()
finally:
    srv.shutdown();_h.release()
