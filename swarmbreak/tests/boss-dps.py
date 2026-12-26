"""
WHY does the finale fall so fast? The shoot bot (hook) plays the whole season stepped headless on EASY from room 1 (SEATS=1|2|4 seats, extra seats are 'bot' players); at each boss room it logs the boss's maximum life, the player's weapon state at the entry and every second the boss's life, so damage per second and the stages are visible.
env SEATS (default 1), SEED (default 7), CAP (season cap, game seconds, default 900)
"""
import sys,os,json,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
SEATS=int(os.environ.get('SEATS','1'));SEED=int(os.environ.get('SEED','7'));CAP=int(os.environ.get('CAP','900'));DIFF=os.environ.get('DIFF','easy')
SIM="""(seats,diff,seed,cap)=>{const s=__swarm,H=__smashed,P=s.players[0];
 s.start();s.setDifficulty(diff);s.resetFx();s.clearField();s.seed(seed);for(let d=1;d<seats;d++)s.join(d);
 s.players.forEach((p,i)=>{if(i>0&&p.dev!==null)p.dev='bot'});
 s.room=0;s.seed(seed);s.startRoom();P.alive=true;P.hits=s.DIFFS[diff].hits;P.inv=0;P.lives=5;
 H.reset();H.dodge(true,{shoot:true});
 const out={boss:[],rooms:[]};let t=0,last=-1,boss=null,bt0=0,trace=[];
 while(t<cap&&s.state==='play'){
   s.step(.5,30);t+=.5;
   if(s.room!==last){ if(boss){out.boss.push({...boss,trace,killedAfter:+(t-bt0).toFixed(1)});boss=null} out.rooms.push({room:s.room+1,at:+t.toFixed(1),lives:P.lives,gun:P.gun,rapid:+(P.rapid||0).toFixed(1),x2:+(P.x2||0).toFixed(1),fast:+(P.fast||0).toFixed(1),cash:P.cash});last=s.room}
   const b=s.foes.find(f=>f.boss);
   if(b&&!boss){boss={room:s.room+1,key:b.bk,max:Math.round(b.max),gun:P.gun,rapid:+(P.rapid||0).toFixed(1),x2:+(P.x2||0).toFixed(1),seats};bt0=t;trace=[]}
   if(b&&boss&&Math.round(t*2)%2===0)trace.push([+(t-bt0).toFixed(0),Math.round(b.hp),b.ph||0]);
 }
 if(boss)out.boss.push({...boss,trace,killedAfter:+(t-bt0).toFixed(1),open:true});
 out.end={state:s.state,room:s.room+1,t:+t.toFixed(0),deaths:H.state().deaths,hits:H.state().hitsTotal};H.dodge(false);return out}"""
_h.acquire('swarmbreak boss-dps.py',10)
srv=S(('127.0.0.1',0),functools.partial(H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/?test=1"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    pg=b.new_context(viewport={'width':844,'height':390}).new_page();pg.set_default_navigation_timeout(120000);pg.set_default_timeout(580000)
    pg.goto(URL);pg.wait_for_function('window.__swarm&&window.__smashed',timeout=90000);pg.wait_for_timeout(1500)
    pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
    for _ in range(120):
        if pg.evaluate("['gunner','brute','grunt','sprinter','mascot','drone'].every(k=>__swarm.pool(k).length>0)&&Object.keys(__swarm.bosses).length>=2"):break
        pg.evaluate("__swarm.players.forEach(p=>{p.inv=1e9;p.lives=9})");pg.wait_for_timeout(1000)
    pg.wait_for_timeout(5000);pg.wait_for_function('__swarm.fxReady',timeout=90000);pg.evaluate('__swarm.fxOff=true;__swarm.pause()')
    r=pg.evaluate(f"({SIM})({SEATS},'{DIFF}',{SEED},{CAP})")
    print('SEATS',SEATS,DIFF,'END',r['end'])
    for x in r['rooms']: print('  enter room',x)
    for bb in r['boss']:
        tr=bb['trace'];print('BOSS room',bb['room'],bb['key'],'max life',bb['max'],'weapon at entry gun',bb['gun'],'rapid',bb['rapid'],'x2',bb['x2'],'| fell after',bb['killedAfter'],'s',('(still open at the cap)' if bb.get('open') else ''))
        print('   life by second [s, hp, phase]:',tr[:40])
    b.close()
finally:
    srv.shutdown();_h.release()
