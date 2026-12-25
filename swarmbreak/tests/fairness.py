# the fairness round: the huge one's cycle, one charge at a time, no overlaps, crowd turns, bursts from one door with a lamp, lives, shock wave, hit arrow
import sys,os,json,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i,flush=True)
    if not g: bad.append(n)
BIG="""()=>{const s=__swarm,P=s.players[0];s.start();s.clearField();s.queue.length=0;P.dev='keys';P.alive=true;P.inv=1e9;P.x=-12;P.z=7;
 for(let i=0;i<3;i++)s.addFoe('mascot',s.DOORS[i]);for(let i=0;i<14;i++)s.addFoe('grunt',s.DOORS[i%4]);
 let laneStart=0,laneW=0,vis=0,maxDev=0,laneGone=0;const log=[],seen={};let maxBusy=0,minBig=9,minPlayer=9,warnLen={},prev={};let t=0;const ms=()=>s.foes.filter(f=>f.kind==='mascot');
 while(t<60){P.x=-12+Math.sin(t)*2;P.z=7;s.step(1/30,30);t+=1/30;
  let busy=0;for(const f of ms()){f.hp=1e9;seen[f.cs]=(seen[f.cs]||0)+1;if(f.cs==='warn'||f.cs==='charge')busy++;
    if(f.cs==='warn'){warnLen[f.__id||(f.__id=Math.random())]=(warnLen[f.__id]||0)+1/30}else if(prev[f.__id||0]!=='warn'){warnLen[f.__id||0]=0}
    if(prev[f.__id||0]==='warn'&&f.cs==='charge')log.push(['warn->charge',+((warnLen[f.__id]||0).toFixed(2))]);prev[f.__id||0]=f.cs}
  for(const f of ms()){if(f.cs==='warn'&&f.lane){laneStart=Math.max(laneStart,Math.hypot(f.lane.g.position.x-f.x,f.lane.g.position.z-f.z));laneW=f.lane.sx/(2*f.r);const bb=s.bboxOf(f.a.g);vis=Math.max(vis,Math.hypot((bb[0]+bb[1])/2-f.x,(bb[2]+bb[3])/2-f.z))}
   if(f.cs==='charge'&&f.x0!==undefined){const dx=f.x-f.x0,dz=f.z-f.z0,perp=Math.abs(dx*Math.cos(f.aim)-dz*Math.sin(f.aim));maxDev=Math.max(maxDev,perp);const bb=s.bboxOf(f.a.g);vis=Math.max(vis,Math.hypot((bb[0]+bb[1])/2-f.x,(bb[2]+bb[3])/2-f.z));
     if(f.csT>1.2&&!s.decals.some(d=>d.kind==='lane'))laneGone++}}
  maxBusy=Math.max(maxBusy,busy);const m=ms();for(let i=0;i<m.length;i++)for(let j=i+1;j<m.length;j++)minBig=Math.min(minBig,Math.hypot(m[i].x-m[j].x,m[i].z-m[j].z)/(m[i].r+m[j].r))}
 return {laneStart:+laneStart.toFixed(2),laneW:+laneW.toFixed(2),vis:+vis.toFixed(2),maxDev:+maxDev.toFixed(2),laneGone,seen,maxBusy,minBig:+minBig.toFixed(2),transitions:log.slice(0,6),lanes:s.decals.length}}"""
CROWD="""()=>{const s=__swarm,P=s.players[0];s.start();s.clearField();s.queue.length=0;P.dev='keys';P.alive=true;P.inv=1e9;P.x=0;P.z=0;
 for(let i=0;i<60;i++)s.addFoe('grunt',s.DOORS[i%4]);let maxAtt=0,gapBad=0,frames=0,circ=0,inner=0,innerWho=[];let t=0;
 while(t<14){P.x=Math.sin(t*.7)*.6;P.z=Math.cos(t*.5)*.4;P.inv=1e9;s.step(1/30,30);t+=1/30;if(Math.floor(t*30)%15)continue;frames++;
  {for(const f of s.foes){if(Math.hypot(f.x-P.x,f.z-P.z)<3){if(f.__in===undefined)f.__in=t}else f.__in=undefined}const near=s.foes.filter(f=>!f.boss&&f.__in!==undefined&&t-f.__in>=.8);if(near.length>inner){inner=near.length;innerWho=near.map(f=>[f.kind,f.role||'-',!!f.hold,+Math.hypot(f.x-P.x,f.z-P.z).toFixed(1),f.tgt===P,+t.toFixed(1)])}}const att=s.foes.filter(f=>f.role==='attack'&&f.tgt===P);maxAtt=Math.max(maxAtt,att.length);circ=Math.max(circ,s.foes.filter(f=>f.role==='circle').length);
  // a free arc of 70 degrees: sort bearings of attackers within 8 m and find the biggest empty sector
  const b=att.map(f=>Math.atan2(f.x-P.x,f.z-P.z)).sort((x,y)=>x-y);let big=b.length?0:6.28;for(let i=0;i<b.length;i++){const n=b[(i+1)%b.length]-b[i];big=Math.max(big,n<=0?n+6.283:n)}
  if(big<70*Math.PI/180)gapBad++}
 return {maxAtt,gapBad,frames,circ,inner,innerWho}}"""
BURSTS="""()=>{const s=__swarm,P=s.players[0];s.start();s.clearField();s.room=3;s.ROOMS[3]={name:'T',grunt:60,sprinter:20,gunner:10,brute:2,th:2};s.startRoom();P.dev='keys';P.alive=true;P.inv=1e9;
 let t=0,bursts=[],cur=null,lampBefore=0,spawnsDuringLamp=0,lastFoes=s.foes.length;
 while(t<40){s.step(1/30,30);t+=1/30;const w=s.waveB;
  if(w&&!cur){cur={di:w.di,idea:w.idea,t0:t,lampSeen:0,spawned:0,doors:new Set()}}
  if(w&&cur&&w.lamp>0){cur.lampSeen+=1/30;if(s.foes.length>lastFoes)spawnsDuringLamp++}
  if(!w&&cur){bursts.push({di:cur.di,idea:cur.idea,lamp:+cur.lampSeen.toFixed(2),start:+cur.t0.toFixed(1)});cur=null}
  lastFoes=s.foes.length}
 return {bursts,spawnsDuringLamp}}"""
LIVES="""()=>{const s=__swarm,P=s.players[0];s.start();P.dev='keys';const out={};out.start=P.lives;
 s.clearField();s.queue.length=0;P.alive=true;P.inv=0;P.hits=1;P.x=0;P.z=0;
 for(let i=0;i<6;i++){s.addFoe('grunt',s.DOORS[0]);const f=s.foes[s.foes.length-1];f.x=.6+i*.05;f.z=0;f.k={...f.k,speed:0};f.at='lunge';f.atT=.3;f.lx=f.lz=0}
 s.step(.2,30);out.after_hit_lives=P.lives;out.alive=P.alive;out.slow=s.slowT>0;out.arrow=!!(s.hitArrow&&s.hitArrow.visible);
 for(let i=0;i<120&&!P.alive&&P.lives>0;i++)s.step(.05,30);   // the wait, then the new life with its shock wave
 out.respawned=P.alive;out.inv=P.inv;out.near=s.foes.filter(f=>Math.hypot(f.x-P.x,f.z-P.z)<4.9).length;
 s.addFoe('grunt',s.DOORS[0]);   // cash threshold life
 P.cash=0;const l0=P.lives;P.lifeAt=3000000;s.addItem('GOLD',99999999,P.x,P.z);s.step(.6,30);out.cashLife=P.lives-l0;
 // touching costs no health: a grunt that is not lunging stands in the player for 1.5 s
 s.clearField();s.queue.length=0;P.alive=true;P.inv=0;P.hits=3;P.x=0;P.z=0;s.addFoe('grunt',s.DOORS[0]);{const g=s.foes[s.foes.length-1];g.x=.3;g.z=0;g.k={...g.k,speed:0};g.role='circle';g.stun=0;}
 for(let i=0;i<45;i++){P.x=0;P.z=0;s.step(1/30,30)}out.hitsAfterTouch=P.hits;
 return out}"""
_h.acquire('swarmbreak fairness.py',9)
srv=S(('127.0.0.1',0),functools.partial(_h.H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    pg=b.new_context(viewport={'width':800,'height':450}).new_page();pg.set_default_navigation_timeout(120000);pg.set_default_timeout(300000)
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/");pg.wait_for_function('window.__swarm',timeout=90000);pg.wait_for_timeout(1500)
    pg.evaluate("__swarm.pickMode('campaign')");pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
    for _ in range(90):
        if pg.evaluate("['gunner','brute','grunt','sprinter','mascot'].every(k=>__swarm.pool(k).length>0)"):break
        pg.wait_for_timeout(1000)
    pg.wait_for_timeout(6000);pg.wait_for_function('__swarm.fxReady',timeout=90000);pg.evaluate('__swarm.fxOff=true;__swarm.pause()')
    ok('the show starts with 3 lives',pg.evaluate("__swarm.START_LIVES")==3)
    r=pg.evaluate(f"({BIG})()");print(r)
    ok('the huge one goes through walk, warn, charge and dizzy',all(k in r['seen'] for k in ('walk','warn','charge','dizzy')),r['seen'])
    ok('only one charge (warn or charge) at a time',r['maxBusy']<=1,r['maxBusy'])
    ok('the warning lasts about 0.9 s',all(.8<=x[1]<=1.0 for x in r['transitions']) and r['transitions'],r['transitions'])
    ok('big bodies never overlap each other (centres at least 0.9 x the sum of radii)',r['minBig']>=.9,r['minBig'])
    ok('the red lane begins under his feet',r['laneStart']<.05,r['laneStart'])
    ok('the lane is as wide as his body (full width = 2 x collision radius)',abs(r['laneW']-1)<.05,r['laneW'])
    ok('his path never leaves the lane (sideways drift under 0.1 m)',r['maxDev']<.1,r['maxDev'])
    ok('the drawn body sits on his position (under 0.6 m)',r['vis']<.6,r['vis'])
    ok('the lane stays while he runs',r['laneGone']==0,r['laneGone'])
    r=pg.evaluate(f"({CROWD})()");print(r)
    ok('at most 8 (+2 already in contact) melee foes attack one player at a time on normal',r['maxAtt']<=10,r['maxAtt'])
    ok('at most 5 enemies inside 3 m of the player, the rest wait further out',r['inner']<=5,r['inner'])
    ok('the rest wait their turn in a circle',r['circ']>=10,r['circ'])
    ok('a 70 degree arc round the player is always free of attackers',r['gapBad']==0,r)
    r=pg.evaluate(f"({BURSTS})()");print(r)
    ok('foes come in bursts, one door each, a lamp flashes for 1 s before any of them appears',len(r['bursts'])>=3 and all(x['lamp']>=.95 for x in r['bursts']) and r['spawnsDuringLamp']==0,r)
    ok('consecutive bursts use different doors',all(r['bursts'][i]['di']!=r['bursts'][i+1]['di'] for i in range(len(r['bursts'])-1)),[x['di'] for x in r['bursts']])
    ok('from room 2 on the bursts have ideas',len({x['idea'] for x in r['bursts']})>=2,{x['idea'] for x in r['bursts']})
    r=pg.evaluate(f"({LIVES})()");print(r)
    ok('touching costs no health: a foe standing in the player (not lunging) takes no heart in 1.5 s',r['hitsAfterTouch']==3,r['hitsAfterTouch'])
    ok('a hit slows time for 0.4 s and shows an arrow to what hit you',r['slow'] and r['arrow'],r)
    ok('the new life comes with 2.5 s safe and a shock wave: nothing within 5 m',r['respawned'] and r['inv']>=2 and r['near']==0,r)
    ok('every 3,000,000 in cash gives an extra life',r['cashLife']>=1,r['cashLife'])
    b.close()
finally:
    srv.shutdown();_h.release()
if bad: print('FAILED',bad);sys.exit(1)
print('PASS fairness')
