"""
The glow BEFORE a touch, one still per kind and format: a grunt (melee), a drone, an orb, the mascot (charge lane) and a gunner (aim glow), each at the moment of its warning (stepped headless, one frame drawn, then the picture is taken).
Files: SHOTS/smashed-glow-<kind>-WxH.png
"""
import sys,os,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
FM=[tuple(int(x) for x in f.split('x')) for f in os.environ.get('FMTS','844x390,1280x720').split(',')]
KINDS=os.environ.get('KINDS','grunt,drone,orb,mascot,gunner').split(',')
JS="""(kind)=>{const s=__swarm,P=s.players[0];s.hookOff();s.start();s.setDifficulty('normal');s.resetFx();s.clearField();s.seed(5);s.room=3;s.startRoom();s.queue.length=0;s.foes.length=0;
 P.alive=true;P.inv=1e9;P.lives=9;P.x=0;P.z=2;P.dev='keys';
 const fx=kind==='mascot'?-7:kind==='gunner'?-6.5:-3.2;s.addFoe(kind,s.DOORS[0]);const f=s.foes[s.foes.length-1];f.x=fx;f.z=2.5;f.cd=0;f.role=null;
 let n=0;const on=()=>kind==='mascot'?f.cs==='warn':kind==='gunner'?f.aimT>0:f.at==='wind';
 while(n<900&&!on()){P.x=0;P.z=2;if(kind==='mascot'){f.x=fx;f.z=2.5}s.step(1/30,30);n++}
 const more=kind==='mascot'?14:kind==='gunner'?5:9;for(let i=0;i<more&&on();i++){P.x=0;P.z=2;s.step(1/30,30)}   // into the warning, where the disc / lane / line has grown
 s.frame(1/60,true);return {kind,frames:n,seen:on(),at:f.at,cs:f.cs,aimT:f.aimT}}"""
_h.acquire('swarmbreak glow-stills.py',9)
srv=S(('127.0.0.1',0),functools.partial(H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    for w,h in FM:
        pg=b.new_context(viewport={'width':w,'height':h}).new_page();pg.set_default_navigation_timeout(120000)
        pg.goto(URL);pg.wait_for_function('window.__swarm',timeout=90000);pg.wait_for_timeout(1500)
        pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
        for _ in range(120):
            if pg.evaluate("['grunt','gunner','drone','orb','mascot'].every(k=>__swarm.pool(k).length>0)"):break
            pg.evaluate("__swarm.players.forEach(p=>{p.inv=1e9;p.lives=9})");pg.wait_for_timeout(1000)
        pg.wait_for_timeout(4000);pg.wait_for_function('__swarm.fxReady',timeout=90000)
        for k in KINDS:
            r=pg.evaluate(f"({JS})('{k}')");pg.wait_for_timeout(300)
            pg.screenshot(path=SHOTS+f'/smashed-glow-{k}-{w}x{h}.png');print(w,h,r,flush=True)
        pg.close()
    b.close()
finally:
    srv.shutdown();_h.release()
