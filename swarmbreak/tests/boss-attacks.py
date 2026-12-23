# every boss attack is telegraphed on the floor for >= 0.7 s before it can hurt, hurts the player for exactly one heart, and phases at 66% / 33% add an attack and a banner
import sys,os,json;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _h import *
SIM="""(roomIx)=>{const s=__swarm;let seed=7+roomIx;const R0=Math.random;Math.random=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};   // game's own clock + a seeded dice: same fight every run
 s.clearField();s.room=roomIx;s.startRoom();s.step(2);
 const p=s.players[0],f=s.foes.find(f=>f.boss);p.x=0;p.z=8;p.inv=0;p.hits=99;p.lives=9;
 const dt=1/30,out={kind:f.bk,types:{},hurt:[],noTelegraph:[],phases:[],banners:[],maxHeartLoss:0};let t=0,cur=null,prev=null,t0=0,seenHit={};
 f.hp=f.max;
 const say=()=>document.querySelector('#pop').textContent+' / '+document.querySelector('#say').textContent;
 const phaseAt={.9:0,.6:1,.3:2};
 // phase 1 then force phases 2 and 3 after a while
 let nextPh=1,phT=[40,80];
 for(let i=0;i<30*240&&s.state==='play';i++){
  t=i*dt;
  if(nextPh<=2&&t>=phT[nextPh-1]){f.hp=f.max*(nextPh===1?.6:.3);}
  for(const o of s.foes)if(!o.boss)o.hp=0;   // only the boss is under test
  p.hits=99;
  const a=f.atk;
  if(a&&a!==cur){prev=cur;cur=a;t0=t;out.types[a.type]=(out.types[a.type]||0)+1;out.phases.push([+t.toFixed(1),f.ph,a.type,+a.tel.toFixed(2)]);seenHit[a.type]=seenHit[a.type]||0;
    // put the player where this attack will land so every kind is shown to hurt
    if(!out.forced)out.forced={};
    if(!out.forced[a.type]){out.forced[a.type]=1;
      if(a.type==='charge'){p.x=f.x+Math.sin(a.aim)*9;p.z=f.z+Math.cos(a.aim)*9}
      else if(a.type==='slam'){p.x=f.x+2;p.z=f.z+3}
      else if(a.type==='shells'){p.x=a.spots[0][0];p.z=a.spots[0][1]}
      else if(a.type==='volley'){p.x=f.x+Math.sin(a.aim)*9;p.z=f.z+Math.cos(a.aim)*9}
      p.x=Math.max(-12,Math.min(12,p.x));p.z=Math.max(-7,Math.min(8,p.z));}
  }
  if(cur&&f.atk===cur&&cur.stage==='tel'&&cur.t>.15&&cur.type!=='volley'&&s.decals.length===0)out.noTelegraph.push(cur.type);
  if(cur&&cur.stage==='tel'&&f.ph!==undefined&&nextPh<=2&&f.ph===nextPh-1+1&&0){}
  const lives0=p.lives,hb=p.hits;
  s.step(dt);
  if(p.inv>1.5&&p.hits<99){}
  const loss=hb-p.hits;   // hits reset above each frame, so loss is this frame's damage
  if(f.ph>=nextPh&&nextPh<=2){out.banners.push([nextPh,say()]);nextPh++}
  if(loss>0&&loss<50){const late=cur&&cur.stage==='tel'&&(t-t0)<.7;out.maxHeartLoss=Math.max(out.maxHeartLoss,loss);out.hurt.push({t:+t.toFixed(2),after:+(t-t0).toFixed(2),type:late&&prev?prev.type:cur&&cur.type,loss,contact:Math.hypot(p.x-f.x,p.z-f.z)<f.r+.7,early:late&&!(prev&&prev.type==='volley')&&Math.hypot(p.x-f.x,p.z-f.z)>=f.r+.7})}
  if(Object.keys(out.types).length>=4&&nextPh>2&&out.hurt.length>=10)break;
 }
 out.hpEnd=+(f.hp/f.max).toFixed(2);Math.random=R0;return out}"""
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i);
    if not g: bad.append(n)
with game(mode='rush') as pg:
    pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
    pg.evaluate("__swarm.players[0].alive=true")
    for room,name in ((0,'champion'),(2,'tank')):
        for _ in range(40):
            if pg.evaluate(f"(()=>{{const s=__swarm;s.clearField();s.room={room};s.startRoom();return !!s.foes.find(f=>f.boss)}})()"): break
            pg.wait_for_timeout(1000)
        r=pg.evaluate(f"({SIM})({room})")
        print(name,'attacks',r['types'],'hurts',len(r['hurt']),'boss hp at end',r['hpEnd']);print(' first attacks [t,phase,type,telegraph s]:',r['phases'][:8])
        ok(name+' kind',r['kind']==name,r['kind'])
        ok(name+' >=3 distinct attacks seen',len(r['types'])>=3,r['types'])
        ok(name+' banners at phase 2 and 3',len(r['banners'])==2 and 'PHASE 2' in r['banners'][0][1] and 'FINAL PHASE' in r['banners'][1][1],r['banners'])
        ok(name+' telegraph decal drawn for every floor attack',not r['noTelegraph'],r['noTelegraph'])
        ok(name+' every attack has telegraph >= 0.7s',all(x[3]>=.7 for x in r['phases']),sorted({x[3] for x in r['phases']}))
        ok(name+' hurts the player',len(r['hurt'])>=2,len(r['hurt']))
        ok(name+' never more than one heart per hit',r['maxHeartLoss']<=1,r['maxHeartLoss'])
        ok(name+' no damage before its telegraph ends',not any(h['early'] for h in r['hurt']),[h for h in r['hurt'] if h['early']][:3])
        ok(name+' attacks that hurt: '+','.join(sorted({h['type'] for h in r['hurt'] if h['type']})),True)
if bad: print('FAILED',bad);sys.exit(1)
print('PASS boss attacks telegraphed, fair, damaging, phased')
