# stills of the four huge enemies in play on the phone (-lo) models at 844x390: brute, mascot, Champion, Tank (a crop round each, scaled up)
import sys,os,io,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
from PIL import Image,ImageDraw
_h.acquire('swarmbreak bigones.py',9)
srv=S(('127.0.0.1',0),functools.partial(_h.H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
B=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/"
tiles=[]
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    def page(q):
        pg=b.new_context(viewport={'width':844,'height':390},device_scale_factor=2).new_page();pg.set_default_navigation_timeout(120000)
        pg.goto(B+q);pg.wait_for_function("window.__swarm&&__swarm.state==='play'",timeout=120000)
        for _ in range(90):
            if pg.evaluate("['gunner','brute','grunt','mascot'].every(k=>__swarm.pool(k).length>0)"):break
            pg.wait_for_timeout(1000)
        return pg
    def crop(pg,label,xy,r=190):
        im=Image.open(io.BytesIO(pg.screenshot())).convert('RGB');W,H=im.size;cx,cy=int(xy[0]*2),int(xy[1]*2)
        c=im.crop((max(0,cx-r*2),max(0,cy-r*2),min(W,cx+r*2),min(H,cy+r*2))).resize((520,520));d=ImageDraw.Draw(c);d.rectangle((0,500,520,520),fill=(0,0,0));d.text((6,504),label,fill=(255,225,77));tiles.append(c)
    # brute and mascot: put one in front of the camera, standing still
    for kind in os.environ.get('KINDS','brute,mascot').split(','):
        pg=page('?lod=lo&room=4')
        pg.evaluate(f"""(()=>{{const s=__swarm,P=s.players[0];P.inv=1e9;P.x=-9;P.z=6;s.clearField();s.queue.length=0;s.addFoe('{kind}',s.DOORS[1]);const f=s.foes.find(q=>q.kind==='{kind}');f.x=0;f.z=-1;f.hp=1e9;f.k={{...f.k,speed:0,shoot:0}};window.__f=f}})()""")
        pg.wait_for_timeout(2500)
        xy=pg.evaluate("(()=>{const s=__swarm,T=s.T,c=s.cam,f=__f;f.x=0;f.z=-1;f.a.g.updateMatrixWorld(true);const bb=new T.Box3().setFromObject(f.a.g),ce=bb.getCenter(new T.Vector3());c.updateMatrixWorld(true);const v=ce.project(c);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]})()")
        crop(pg,kind+' (phone model, 844x390)',xy if kind!='mascot' else [422,195],190 if kind!='mascot' else 422);pg.context.close()
    for q,lab in ((('?lod=lo&mode=rush&room=1','Champion (phone model, 844x390)'),('?lod=lo&mode=rush&room=3','Tank (phone model, 844x390)')) if not os.environ.get('NOBOSS') else ()):
        pg=page(q)
        for _ in range(90):
            if pg.evaluate("!!__swarm.foes.find(f=>f.boss)"):break
            pg.wait_for_timeout(1000)
        pg.evaluate("(()=>{const P=__swarm.players[0];P.inv=1e9})()");pg.wait_for_timeout(4500)
        xy=pg.evaluate("(()=>{const s=__swarm,T=s.T,c=s.cam,f=s.foes.find(f=>f.boss);c.updateMatrixWorld(true);const v=new T.Vector3(f.x,2.2,f.z).project(c);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]})()")
        crop(pg,lab,xy,230);pg.context.close()
    b.close()
finally:
    srv.shutdown();_h.release()
sheet=Image.new('RGB',(1040,1040))
for i,t in enumerate(tiles): sheet.paste(t,((i%2)*520,(i//2)*520))
os.makedirs(SHOTS,exist_ok=True);sheet.save(SHOTS+'/'+os.environ.get('SHEET','smashed-big-ones-844x390.png'));print('saved sheet',len(tiles))
