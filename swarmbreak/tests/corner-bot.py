"""
Corner bot: a player who stands in a corner all match and never moves or shoots must NOT live longer than the normal bot (the careful bot that fights and dodges).
Survival time = seconds until his last life is gone, capped at 90 s of play. Reports both means.
env N (matches per bot, default 8), SEED0
"""
import sys,os,json,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
N=int(os.environ.get('N','8'));SEED0=int(os.environ.get('SEED0','0'))
JS="""(seeds,corner)=>{const s=__swarm,P=s.players[0];const out=[];
 for(const seed of seeds){s.seed(seed);s.start();s.setDifficulty('normal');s.resetFx();s.ROOMS[1]={name:'C',grunt:130,gunner:14,brute:4,sprinter:14,th:1};s.clearField();s.room=1;
  P.dev=corner?'keys':'bot';P.lives=3;s.seed(seed);s.startRoom();P.alive=true;P.hits=3;P.inv=0;P.x=corner?13.4:0;P.z=corner?8.4:1.5;
  let t=0,lives=P.lives;while(t<90&&s.state==='play'){if(corner){P.x=13.4;P.z=8.4}s.step(1/30,30);t+=1/30;if(P.lives<=0&&!P.alive)break}
  out.push(+t.toFixed(1))}
 s.seed(null);return out}"""
_h.acquire('swarmbreak corner-bot.py',9)
srv=S(('127.0.0.1',0),functools.partial(_h.H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    pg=b.new_context(viewport={'width':844,'height':390}).new_page();pg.set_default_navigation_timeout(120000);pg.set_default_timeout(580000)
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/");pg.wait_for_function('window.__swarm',timeout=90000);pg.wait_for_timeout(1500)
    pg.evaluate("__swarm.pickMode('campaign')");pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
    for _ in range(90):
        if pg.evaluate("['gunner','brute','grunt','sprinter'].every(k=>__swarm.pool(k).length>0)"):break
        pg.wait_for_timeout(1000)
    pg.wait_for_timeout(3000);pg.wait_for_function('__swarm.fxReady',timeout=90000);pg.evaluate('__swarm.pause()')
    seeds=list(range(1+SEED0,N+1+SEED0))
    c=pg.evaluate("(a)=>("+JS+")(...a)",[seeds,True]);n=pg.evaluate("(a)=>("+JS+")(...a)",[seeds,False])
    mc=sum(c)/len(c);mn=sum(n)/len(n)
    print('corner bot survival (s):',c,'mean',round(mc,1));print('normal bot survival (s):',n,'mean',round(mn,1))
    b.close()
finally:
    srv.shutdown();_h.release()
if mc>mn: print('FAILED the corner lives longer than the normal bot');sys.exit(1)
print('PASS corner is not a safe spot')
