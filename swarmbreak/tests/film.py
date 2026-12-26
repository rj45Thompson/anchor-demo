"""
A 10 s film of the fight (real renderer, fixed 1/30 s step, a frame every 3 steps = 10 fps) as an animated GIF: the careful bot fights a mixed crowd (grunts, sprinters, gunners, brutes).
env VW, VH (default 844 390), START (seconds of fight before the film, default 4), OUT
"""
import sys,os,io,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
from PIL import Image
VW=int(os.environ.get('VW','844'));VH=int(os.environ.get('VH','390'));START=float(os.environ.get('START','4'))
JS="""async (a)=>{const [start]=a,s=__swarm,P=s.players[0];s.seed(11);s.start();s.setDifficulty('normal');s.resetFx();s.ROOMS[1]={name:'FILM',grunt:60,gunner:12,brute:3,sprinter:10,th:1};s.clearField();s.room=1;P.dev='bot';P.lives=5;s.seed(11);s.startRoom();P.alive=true;P.hits=3;P.inv=0;P.x=0;P.z=1.5;s.resetFx();s.seed(11);
 s.hookOff();for(let i=0;i<start*30;i++)s.frame(1/30,true);window.__film=1;return true}"""
STEP="""(n)=>{const s=__swarm;for(let i=0;i<n;i++)s.frame(1/30,true);return s.state}"""
_h.acquire('swarmbreak film.py',9)
srv=S(('127.0.0.1',0),functools.partial(_h.H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    pg=b.new_context(viewport={'width':VW,'height':VH}).new_page();pg.set_default_navigation_timeout(120000);pg.set_default_timeout(300000)
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/?lod=lo");pg.wait_for_function('window.__swarm',timeout=90000);pg.wait_for_timeout(1500)
    pg.evaluate("__swarm.pickMode('campaign')");pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
    for _ in range(90):
        if pg.evaluate("['gunner','brute','grunt','sprinter'].every(k=>__swarm.pool(k).length>0)"):break
        pg.wait_for_timeout(1000)
    pg.wait_for_timeout(3000);pg.wait_for_function('__swarm.fxReady',timeout=90000)
    pg.evaluate("(a)=>("+JS+")(a)",[START])
    frames=[]
    for i in range(100):
        pg.evaluate(STEP,3);im=Image.open(io.BytesIO(pg.screenshot())).convert('RGB');frames.append(im.quantize(colors=128,method=Image.Quantize.MEDIANCUT))
    out=os.environ.get('OUT',SHOTS+f'/smashed-film-{VW}x{VH}.gif')
    frames[0].save(out,save_all=True,append_images=frames[1:],duration=100,loop=0,optimize=True)
    print('saved',out,os.path.getsize(out)//1024,'KB',len(frames),'frames')
    b.close()
finally:
    srv.shutdown();_h.release()
