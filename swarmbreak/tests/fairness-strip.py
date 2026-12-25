# a frame strip at 844x390 of the fairness round in play: door lamp, a burst from one door, the crowd waiting in a circle, the huge one warning / charging / dizzy, the hit arrow, the shock wave of a new life
import sys,os,io,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
from PIL import Image,ImageDraw
_h.acquire('swarmbreak fairness-strip.py',9)
srv=S(('127.0.0.1',0),functools.partial(_h.H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
frames=[]
VW=int(os.environ.get('VW','844'));VH=int(os.environ.get('VH','390'))
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    pg=b.new_context(viewport={'width':VW,'height':VH}).new_page();pg.set_default_navigation_timeout(120000)
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/?lod=lo&room=7");pg.wait_for_function("window.__swarm&&__swarm.state==='play'",timeout=120000)
    for _ in range(90):
        if pg.evaluate("['gunner','brute','grunt','sprinter','mascot'].every(k=>__swarm.pool(k).length>0)"):break
        pg.wait_for_timeout(1000)
    def shot(label):
        im=Image.open(io.BytesIO(pg.screenshot())).convert('RGB');d=ImageDraw.Draw(im);d.rectangle((0,VH-14,VW,VH),fill=(0,0,0));d.text((4,VH-12),label,fill=(255,225,77));frames.append(im)
    def wait(js,label,t=40000):
        try: pg.wait_for_function(js,timeout=t);shot(label)
        except Exception: print('missed',label)
    pg.evaluate("(()=>{const s=__swarm,P=s.players[0];P.inv=1e9;P.lives=9;P.hits=3})()")
    wait("!!__swarm.waveB&&__swarm.waveB.lamp>0.2","the door lamp flashes 1 s before the burst")
    wait("!!__swarm.waveB&&__swarm.waveB.lamp<=0&&__swarm.foes.length>3","the burst comes out of that one door")
    pg.wait_for_timeout(4000);wait("__swarm.foes.filter(f=>f.role==='circle').length>=6","the rest circle and wait their turn")
    pg.evaluate("(()=>{const s=__swarm,P=s.players[0];P.x=-9;P.z=6;s.clearField();s.queue.length=0;s.addFoe('mascot',s.DOORS[0]);s.addFoe('mascot',s.DOORS[1])})()")
    wait("__swarm.foes.some(f=>f.cs==='warn')","the huge one stops and paints its lane (0.9 s)",60000)
    wait("__swarm.foes.some(f=>f.cs==='charge')","it charges straight, cannot turn",20000)
    wait("__swarm.foes.some(f=>f.cs==='dizzy')","wall skid, then 1.5 s dizzy: your chance",20000)
    pg.evaluate("(()=>{const s=__swarm,P=s.players[0];s.clearField();s.queue.length=0;P.inv=0;P.hits=3;P.x=0;P.z=0;s.addFoe('grunt',s.DOORS[0]);const f=s.foes[0];f.x=.5;f.z=0;f.k={...f.k,speed:0}})()")
    wait("__swarm.slowT>0||(__swarm.hitArrow&&__swarm.hitArrow.visible)","a hit: 0.4 s slow motion and an arrow to what hit you",10000)
    pg.evaluate("(()=>{const s=__swarm,P=s.players[0];P.inv=0;P.hits=1;P.lives=3;s.clearField();s.queue.length=0;P.x=0;P.z=0;for(let i=0;i<10;i++){s.addFoe('grunt',s.DOORS[i%4]);const f=s.foes[s.foes.length-1];f.x=Math.cos(i)*1.5;f.z=Math.sin(i)*1.5}})()")
    pg.wait_for_timeout(600);wait("!__swarm.players[0].alive",'the last heart goes',8000)
    wait("__swarm.players[0].alive&&__swarm.players[0].inv>1.5","a new life: shock wave clears 5 m, 2.5 s safe",8000)
    pg.evaluate("document.body.dataset.x=1");b.close()
finally:
    srv.shutdown();_h.release()
cols=3 if VW>VH else 5;W,H=VW,VH;rows=(len(frames)+cols-1)//cols;sheet=Image.new('RGB',(cols*W//2,rows*H//2))
for i,f in enumerate(frames): sheet.paste(f.resize((W//2,H//2)),((i%cols)*W//2,(i//cols)*H//2))
os.makedirs(SHOTS,exist_ok=True);sheet.save(SHOTS+'/smashed-fairness-strip-%dx%d.png'%(VW,VH)+'');print('saved',len(frames))
