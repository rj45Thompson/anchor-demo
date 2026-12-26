"""
A corner is neither a safe spot nor a trap. A foe may only START a melee wind-up while the player has a free side step; if he is boxed in DURING the wind-up
the foe holds the raised pose (0.5 s at most) and then shoves: no damage, the player is pushed out toward the middle of the floor.
 1) open floor: the foe winds up and lunges (normal behaviour, the warning is kept)
 2) boxed in from the start (bodies on both sides): no wind-up starts, nobody is hurt in 4 s
 3) boxed in during the wind-up: the pose is held, then a shove after at most 0.5 s: no damage, the player ends up away from the spot
"""
import sys,os,json,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i,flush=True)
    if not g: bad.append(n)
SETUP="""(s,P,px,pz)=>{s.seed(3);s.start();s.setDifficulty('normal');s.resetFx();s.ROOMS[1]={name:'B',grunt:1,th:1};s.clearField();s.room=1;P.dev='keys';P.lives=5;s.seed(3);s.startRoom();
 P.alive=true;P.hits=3;P.inv=0;P.x=px;P.z=pz;s.queue.length=0;s.foes.length=0}"""
JS="""(mode)=>{const s=__swarm,P=s.players[0],out={mode};
 const SETUP="""+SETUP+""";
 const body=(x,z)=>{s.addFoe('grunt',s.DOORS[0]);const f=s.foes[s.foes.length-1];f.x=x;f.z=z;f.k={...f.k,speed:0};f.role='circle';f.stun=99;return f};
 const att=(x,z)=>{s.addFoe('grunt',s.DOORS[0]);const f=s.foes[s.foes.length-1];f.x=x;f.z=z;f.k={...f.k,speed:0.01};return f};
 if(mode==='open'){SETUP(s,P,0,0);const f=att(2.0,0);let t=0,winds=0,lunge=false;while(t<4){P.x=0;P.z=0;s.step(1/30,30);t+=1/30;if(f.at==='wind')winds++;if(f.at==='lunge')lunge=true}out.windFrames=winds;out.lunged=lunge;out.hits=P.hits}
 if(mode==='boxed'){SETUP(s,P,13.4,8.4);body(12.4,8.4);body(13.4,7.4);const f=att(12.0,7.2);let t=0,winds=0;while(t<4){P.x=13.4;P.z=8.4;P.inv=0;s.step(1/30,30);t+=1/30;if(f.at==='wind')winds++}out.windFrames=winds;out.hits=P.hits;out.at=f.at||'none'}
 if(mode==='during'){SETUP(s,P,8,3);const f=att(6.2,3);f.k={...f.k,speed:0};let t=0,wind0=-1,shoveT=-1;
   while(t<5){P.x=P.x;P.inv=0;
     if(wind0<0&&f.at==='wind'){wind0=t;body(8,4.0);body(8,2.0)}     // boxed in right after the wind-up started (bodies on both sides)
     s.step(1/30,30);t+=1/30;
     if(f.at==='shove'&&shoveT<0)shoveT=t;if(shoveT>=0&&t>shoveT+.4)break}
   out.windStart=+wind0.toFixed(2);out.shoveAt=+shoveT.toFixed(2);out.heldFor=+(shoveT-wind0).toFixed(2);out.hits=P.hits;out.dist=+Math.hypot(P.x-8,P.z-3).toFixed(2)}
 return out}"""
_h.acquire('swarmbreak boxed-in.py',9)
srv=S(('127.0.0.1',0),functools.partial(_h.H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    pg=b.new_context(viewport={'width':844,'height':390}).new_page();pg.set_default_navigation_timeout(120000);pg.set_default_timeout(300000)
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/");pg.wait_for_function('window.__swarm',timeout=90000);pg.wait_for_timeout(1500)
    pg.evaluate("__swarm.pickMode('campaign')");pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
    for _ in range(90):
        if pg.evaluate("['gunner','brute','grunt','sprinter'].every(k=>__swarm.pool(k).length>0)"):break
        pg.wait_for_timeout(1000)
    pg.wait_for_timeout(3000);pg.wait_for_function('__swarm.fxReady',timeout=90000);pg.evaluate('__swarm.pause()')
    r=pg.evaluate(JS,'open');print(r);ok('open floor: the foe winds up (0.5 s) and lunges',r['windFrames']>=14 and r['lunged'],r)
    r=pg.evaluate(JS,'boxed');print(r);ok('boxed in from the start: no wind-up starts and nobody is hurt',r['windFrames']==0 and r['hits']==3,r)
    r=pg.evaluate(JS,'during');print(r);ok('boxed in during the wind-up: the pose is held, then a shove within 0.5 s',r['shoveAt']>0 and 0.3<=r['heldFor']<=0.62,r)
    ok('the shove does no damage and pushes the player out of the corner',r['hits']==3 and r['dist']>1.0,r)
    b.close()
finally:
    srv.shutdown();_h.release()
if bad: print('FAILED',bad);sys.exit(1)
print('PASS boxed in')
