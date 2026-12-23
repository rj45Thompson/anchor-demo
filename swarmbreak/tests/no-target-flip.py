# foes keep a target (hysteresis) and their animation state does not flip per frame. Counterfactual: the old rule (nearest player, every frame) on the same positions.
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _h import *
SIM="""(np)=>{const s=__swarm;s.clearField();s.room=1;s.startRoom();s.queue.length=0;
 const ps=s.players.slice(0,np);ps.forEach((p,i)=>{p.dev='bot';p.alive=true;p.inv=1e9;p.lives=9});
 for(let i=0;i<14;i++)s.addFoe(['grunt','gunner','sprinter'][i%3],s.DOORS[i%4]);
 let oldA=0,lastA=new Map(),old=0,sec=12,dt=1/30,last=new Map(),n=0;
 for(let t=0;t<sec*30;t++){
  ps.forEach((p,i)=>{const a=i*6.283/np,j=t*dt*9;p.x=Math.cos(a)*1.3+.45*Math.sin(j+i*2);p.z=1+Math.sin(a)*1.3+.45*Math.cos(j*1.3+i);});   // players weave around the floor
  for(const f of s.foes)f.hp=1e9;s.step(dt);
  for(const f of s.foes){if(f.boss)continue;let b=null,bd=1e18;for(const p of ps){const d=(p.x-f.x)**2+(p.z-f.z)**2;if(d<bd){bd=d;b=p}}
   if(last.has(f)&&last.get(f)!==b)old++;last.set(f,b);const at=bd<(f.r+1.4)**2;if(lastA.has(f)&&lastA.get(f)!==at)oldA++;lastA.set(f,at)}
 }
 let sw=0,asw=0,cnt=0;for(const f of s.foes){if(f.boss)continue;cnt++;sw+=f.tswitch||0;asw+=f.aswitch||0}
 // dead foes are gone from the list; use the running totals kept on the page
 return {foes:cnt,oldSwitches:old,oldAnim:oldA,newSwitches:sw,animSwitches:asw}}"""
res={}
with game() as pg:
    pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
    for n in (2,3,4):
        r=pg.evaluate(f"({SIM})({n})");res[n]=r;print(n,'players',r)
    # per-foe-per-second rates over the same window
    for n,r in res.items():
        per=lambda v:round(v/max(1,r['foes'])/12,2)
        print(f"{n} players: switches/foe/s old={per(r['oldSwitches'])} new={per(r['newSwitches'])} anim old={per(r['oldAnim'])} new={per(r['animSwitches'])}")
    for n,r in res.items():
        assert r['newSwitches']*3<=max(1,r['oldSwitches']),'target still flips'
    for n,r in res.items(): assert r['animSwitches']<=r['oldAnim'],'anim flips'
    print('PASS target + animation hysteresis')
