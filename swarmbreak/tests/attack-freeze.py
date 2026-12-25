"""
An attack must never freeze half-way: if a foe is stunned (shock wave) or changes role in the middle of its wind-up or lunge, the attack ends cleanly
(state cleared), and a foe that is not lunging never hurts on touch. Old code: the state machine was only stepped in the plain-chase branch, so a stunned
foe stayed 'lunge' (or 'wind') for ever and hurt the player on touch with no warning. Red on the old code, green after the fix.
"""
import sys,os,json,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i,flush=True)
    if not g: bad.append(n)
JS="""(phase)=>{const s=__swarm,P=s.players[0];s.seed(5);s.start();s.setDifficulty('normal');s.resetFx();s.ROOMS[1]={name:'F',grunt:1,th:1};s.clearField();s.room=1;P.dev='keys';P.lives=5;s.seed(5);s.startRoom();
 P.alive=true;P.hits=3;P.inv=0;P.x=0;P.z=0;s.queue.length=0;s.foes.length=0;s.addFoe('grunt',s.DOORS[3]);const f=s.foes[0];f.x=2.3;f.z=0;f.k={...f.k,speed:0.01};
 const out={};let t=0;
 while(t<8&&f.at!==phase){P.x=0;P.z=0;P.inv=1e9;s.step(1/30,30);t+=1/30}
 out.reached=f.at;
 f.stun=2.5;                                   // what a shock wave does to a foe
 P.inv=1e9;for(let i=0;i<20;i++){P.x=0;P.z=0;s.step(1/30,30)}
 out.atAfterStun=f.at||'none';
 P.inv=0;P.hits=3;P.x=f.x;P.z=f.z;s.step(.3,30);  // the player stands in the stunned foe
 out.hitsAfterTouch=P.hits;
 return out}"""
_h.acquire('swarmbreak attack-freeze.py',9)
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
    for phase in ('lunge','wind'):
        r=pg.evaluate("(a)=>("+JS+")(a)",phase);print(phase,r)
        ok(f'the foe reached the {phase} state',r['reached']==phase,r)
        ok(f'a foe stunned mid-{phase} ends its attack (state cleared, not frozen)',r['atAfterStun'] in ('none','rest'),r['atAfterStun'])
        ok(f'a stunned foe mid-{phase} does not hurt on touch',r['hitsAfterTouch']==3,r['hitsAfterTouch'])
    b.close()
finally:
    srv.shutdown();_h.release()
if bad: print('FAILED',bad);sys.exit(1)
print('PASS attack freeze')
