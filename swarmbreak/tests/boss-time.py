"""
Time per boss, the shoot bot (hook) stepped headless on EASY: each boss room fresh (champion = room 5, tank = room 10) at 1 and 4 seats, BASIC GUN ONLY (specials are taken away every half second) and with the prizes of the room (default gun state as dropped: the bot also picks up what the gun wave drops when it walks over it).
Prints boss max life, seconds to the fall, the phases (life every 2 s), hits taken, and whether the gun wave happened.
env MODE=basic|free (default basic), SEATS (default 1,4), ROOMS (default 5,10), SEED
"""
import sys,os,json,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
MODE=os.environ.get('MODE','basic');SEATS=[int(x) for x in os.environ.get('SEATS','1,4').split(',')];ROOMS=[int(x) for x in os.environ.get('ROOMS','5,10').split(',')];SEED=int(os.environ.get('SEED','7'));DIFF=os.environ.get('DIFF','easy')
SIM="""(room,seats,diff,seed,basic)=>{const s=__swarm,H=__smashed,P=s.players[0];
 s.start();s.setDifficulty(diff);s.resetFx();s.clearField();s.seed(seed);for(let d=1;d<seats;d++)s.join(d);
 s.players.forEach((p,i)=>{if(i>0&&p.dev!==null)p.dev='bot'});
 s.room=room-1;s.seed(seed);s.startRoom();for(const p of s.players){if(p.dev!==null){p.alive=true;p.hits=s.DIFFS[diff].hits;p.inv=0;p.lives=9;p.x=(p.i-1.5)*2;p.z=3}}
 H.reset();H.dodge(true,{shoot:true});let t=0,bt=null,trace=[],max=0,wave=false,flinches=0,lastPh=0;
 while(t<420&&s.state==='play'){
   s.step(.5,30);t+=.5;if(basic)for(const p of s.players){p.gun=null;p.rapid=0;p.x2=0;p.fast=0}
   for(const p of s.players)if(p.dev!==null&&p.lives<5)p.lives=9;
   const b=s.foes.find(f=>f.boss);
   if(b){if(bt===null){bt=t;max=Math.round(b.max)} if(b.waved)wave=true; if((b.ph||0)>lastPh){lastPh=b.ph;flinches++} if(Math.round((t-bt)*2)%4===0)trace.push([+(t-bt).toFixed(0),Math.round(b.hp),b.ph||0])}
   else if(bt!==null){break}
 }
 const st=H.state();H.dodge(false);return {room,seats,max,fall:bt===null?null:+(t-bt).toFixed(1),total:+t.toFixed(0),trace,wave,phases:lastPh,hits:st.hitsTotal,deaths:st.deaths,state:s.state}}"""
_h.acquire('swarmbreak boss-time.py',10)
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
    for room in ROOMS:
        for seats in SEATS:
            r=pg.evaluate(f"({SIM})({room},{seats},'{DIFF}',{SEED},{'true' if MODE=='basic' else 'false'})")
            print(f"{MODE} room {room} ({'champion' if room==5 else 'tank'}) seats {seats}: max life {r['max']}, fell after {r['fall']} s (room total {r['total']} s), phases reached {r['phases']}, gun wave {r['wave']}, hits {r['hits']} deaths {r['deaths']}, state {r['state']}",flush=True)
            print('   life [s, hp, phase]:',r['trace'][:30],flush=True)
    b.close()
finally:
    srv.shutdown();_h.release()
