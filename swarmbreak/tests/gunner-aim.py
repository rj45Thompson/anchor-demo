"""
A gunner aims before it shoots: it stops, a muzzle glow and a thin aim line show for 0.3 s while it is inside the picture, the direction is LOCKED when the glow starts,
the bolt then goes along that line, and the overall rate of fire is unchanged (gunners stay a threat).
"""
import sys,os,json,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i,flush=True)
    if not g: bad.append(n)
JS="""()=>{const s=__swarm,P=s.players[0];s.seed(9);s.start();s.setDifficulty('normal');s.resetFx();s.ROOMS[1]={name:'G',gunner:1,th:1};s.clearField();s.room=1;P.dev='keys';P.lives=5;s.seed(9);s.startRoom();
 P.alive=true;P.hits=3;P.inv=1e9;P.x=9;P.z=4;s.queue.length=0;s.foes.length=0;s.step(1.5,30);
 s.addFoe('gunner',s.DOORS[0]);const f=s.foes[0];f.x=3.5;f.z=4;f.k={...f.k,speed:0};f.cd=0;
 const out={glowFrames:0,locked:true,shots:0,aimAng:null,shotAng:null,glowVisible:true};let t=0,wasAim=false,fired=[];
 while(t<20){P.x=9;P.z=4+Math.sin(t*3)*2.5;   // the player sidesteps all the time: a locked line must miss him sometimes
   const before=s.enemyShots.length;s.step(1/30,30);t+=1/30;
   if(f.aimT>0){out.glowFrames++;if(out.aimAng===null)out.aimAng=f.aimAng;else if(Math.abs(out.aimAng-f.aimAng)>1e-9&&!wasAim)out.aimAng=f.aimAng;if(Math.abs(f.aimAng-out.aimAng)>1e-9)out.locked=false;wasAim=true;if(!s.onScreen(f.x,f.z,1))out.glowVisible=false}else wasAim=false;
   if(s.enemyShots.length>before){const e=s.enemyShots[s.enemyShots.length-1];out.shots++;fired.push([+t.toFixed(2),+Math.atan2(e.vx,e.vz).toFixed(3),+out.aimAng.toFixed(3)])}}
 out.fired=fired.slice(0,5);return out}"""
_h.acquire('swarmbreak gunner-aim.py',9)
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
    r=pg.evaluate(JS);print(r)
    per=r['glowFrames']/max(1,r['shots'])
    ok('the glow lasts 0.3 s before every shot (9 frames at 30 fps, +-1)',8<=per<=10,round(per,2))
    ok('the aim direction is locked from the start of the glow',r['locked'])
    ok('every bolt leaves along the locked line',all(abs(x[1]-x[2])<.01 for x in r['fired']),r['fired'])
    ok('the glow is inside the picture whenever it shows',r['glowVisible'])
    ok('the rate of fire is unchanged: one volley per 2.6 s (6 to 9 in 20 s)',6<=r['shots']<=9,r['shots'])
    b.close()
finally:
    srv.shutdown();_h.release()
if bad: print('FAILED',bad);sys.exit(1)
print('PASS gunner aim')
