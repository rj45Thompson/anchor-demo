# close-up of one enemy of each type (untinted variant, standing still) so the simplified model can be compared with the original
# TAG=before ROOT2=<worktree with the original models> or default (after); W/H and LODQ select 1280x720 or 915x412 with the phone models
import sys,os,io,threading,functools,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
from PIL import Image
TAG=os.environ.get('TAG','after');W=int(os.environ.get('W',1280));HH=int(os.environ.get('H',720));LODQ=os.environ.get('LODQ','')
ROOT2=os.environ.get('ROOT2',_h.ROOT)
_h.acquire() if '_h' in dir() else __import__('_h').acquire()
srv=S(('127.0.0.1',0),functools.partial(H,directory=ROOT2));threading.Thread(target=srv.serve_forever,daemon=True).start()
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    c=b.new_context(viewport={'width':W,'height':HH},device_scale_factor=2);pg=c.new_page();pg.set_default_navigation_timeout(150000)
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/{LODQ}");pg.wait_for_function('window.__swarm',timeout=90000);pg.wait_for_timeout(1500)
    pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
    pg.wait_for_timeout(15000)   # the other models finish loading
    os.makedirs(SHOTS,exist_ok=True);tiles=[]
    for kind in os.environ.get('KINDS','brute,gunner,sprinter,grunt').split(','):
        pg.evaluate(f"""(()=>{{const s=__swarm;s.clearField();s.room=1;s.startRoom();s.queue.length=0;const p=s.players[0];p.x={'-11' if W>1000 else '-1.5'};p.z={'6' if W>1000 else '3.2'};p.inv=1e9;p.hits=99;p.lives=9;
          s.addFoe('{kind}',s.DOORS[0]);const f=s.foes[s.foes.length-1];f.x=0;f.z=1;f.hp=1e9;f.k={{...f.k,speed:0,shoot:0}};window.__f=f}})()""")
        pg.wait_for_timeout(1800)
        pg.evaluate("(()=>{const f=__f;f.x=0;f.z=1;f.hp=1e9})()")
        xy=pg.evaluate("""(()=>{const s=__swarm,T=s.T,c=s.cam,f=__f;c.updateMatrixWorld(true);const v=new T.Vector3(f.x,f.k.h/2,f.z).project(c);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]})()""")
        pg.wait_for_timeout(300)
        r=130 if W>1000 else 110
        im=Image.open(io.BytesIO(pg.screenshot())).convert('RGB');s2=2
        box=(int((xy[0]-r)*s2),int((xy[1]-r*1.1)*s2),int((xy[0]+r)*s2),int((xy[1]+r*1.1)*s2));tile=im.crop(box).resize((420,460));tiles.append(tile)
    sheet=Image.new('RGB',(420*len(tiles),460));[sheet.paste(t,(i*420,0)) for i,t in enumerate(tiles)]
    sheet.save(f'{SHOTS}/smashed-closeup-{TAG}{os.environ.get('SUF','')}-{W}x{HH}.png');print('saved',TAG,W,HH)
    b.close()
finally:
    srv.shutdown()
    __import__('_h').release()
