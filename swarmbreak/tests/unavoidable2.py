"""
UNAVOIDABLE-HIT COUNTER, version 2 (strict, defined in writing before any bar run; producer decision).
The old counter (unavoidable.py) is kept unchanged and its number is always printed next to this one.

A hit is UNAVOIDABLE if ANY of these is true:
  a) there was no visible warning of at least 0.5 s on the screen. Outside the picture counts as no warning.
     An edge arrow counts only if it was shown for the full 0.5 s. Here the warnings are: a foe's wind-up (0.5 s,
     the foe must be inside the picture for every frame of it) and, for a shot, its flight (0.5 s visible before it hits).
     A touch with no wind-up (the old contact build, or any other source) has no warning at all.
  b) from the start of the warning plus 0.25 s reaction time, at the player's real speed (7.6 m/s), no path leads
     out of ALL lanes and shots active in that window, with foes' bodies as real obstacles (a body that blocks the
     way, or pushes, counts against the player). For a lunge the lunge locks onto wherever the player stands when
     the wind-up ends, so the search covers every place the player can reach in the reaction window and then every
     direction to leave the lane.
  c) the player was stunned or pushed by another foe during the window so that b) fails (foes' recorded bodies are
     obstacles in b), so this is covered by the same search).

Checks the counter must pass BEFORE it counts anything (modes of this file):
  CASES=1    five hand-made cases with known answers (free field, ring closed, corner pocket, two lanes crossed, foe outside the picture)
  CONTACT=1  the OLD contact build (?contact=1): every contact hit has no warning, so ~100% must come out unavoidable
  DODGE=1    an independent dodge-only bot (0.25 s reaction, sees only the picture's content, never shoots): its hits are listed one by one
Plain run: the same bot as unavoidable.py (SLOPPY=1 adds random mistakes: WILD=.3 is the 30% bot, WILD=.7 the 70% stress bot).
env: N, SEED0, WILD, SLOPPY, DODGE, CONTACT, CASES, OUT
"""
import sys,os,json,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
N=int(os.environ.get('N','60'));SEED0=int(os.environ.get('SEED0','0'));WILD=os.environ.get('WILD','.3');SLOPPY=bool(os.environ.get('SLOPPY'))
DODGE=bool(os.environ.get('DODGE'));CONTACT=bool(os.environ.get('CONTACT'));CASES=bool(os.environ.get('CASES'))

# ---------------------------------------------------------------- the evaluator (pure functions on a recorded history)
EV="""
(()=>{
const PS=7.6,PR=.35,DT=1/30,AXp=13.5,AZp=8.5,LUNGE_V=8.5,LUNGE_N=10;
const dirs=[];for(let k=0;k<16;k++){const a=k*Math.PI/8;dirs.push([Math.sin(a),Math.cos(a)])}dirs.push([0,0]);
const H=(h,j)=>h[Math.max(0,Math.min(j,h.length-1))];
const blocked=(h,j,x,z)=>{for(const f of H(h,j).foes)if(Math.hypot(x-f.x,z-f.z)<f.r+PR-.05)return true;return false};
const step=(h,j,p,d)=>{const nx=Math.max(-AXp,Math.min(AXp,p[0]+d[0]*PS*DT)),nz=Math.max(-AZp,Math.min(AZp,p[1]+d[1]*PS*DT));return blocked(h,j,nx,nz)?p:[nx,nz]};
const otherLunge=(h,j,p,exceptId)=>{for(const f of H(h,j).foes)if(f.id!==exceptId&&f.at==='lunge'&&Math.hypot(p[0]-f.x,p[1]-f.z)<f.r+PR)return true;return false};
function evalLunge(h,hitIdx,id){
  const foe=(j)=>H(h,j).foes.find(f=>f.id===id);
  let iL=-1;for(let j=Math.min(hitIdx,h.length-1);j>=1;j--){const f=foe(j),g=foe(j-1);if(f&&f.at==='lunge'&&(!g||g.at!=='lunge')){iL=j;break}}
  if(iL<0)return{un:true,why:'a: no wind-up before this touch'};
  let iW=iL;while(iW>0&&foe(iW-1)&&foe(iW-1).at==='wind')iW--;
  const nW=iL-iW;if(nW<14)return{un:true,why:'a: wind-up only '+(nW/30).toFixed(2)+' s'};
  for(let j=iW;j<iL;j++)if(!foe(j).vis)return{un:true,why:'a: outside the picture during the wind-up'};
  const iR=Math.min(iL,iW+8),P0=H(h,iR).P,F0=foe(iL),r=F0.r;
  for(const a of dirs){let p=P0.slice();for(let j=iR;j<iL;j++)p=step(h,j+1,p,a);
    let dx=p[0]-F0.x,dz=p[1]-F0.z;const dd=Math.hypot(dx,dz)||1;dx/=dd;dz/=dd;
    for(const b of dirs){let q=p.slice(),ok=true;
      for(let k=1;k<=LUNGE_N&&ok;k++){q=step(h,iL+k,q,b);const sx=F0.x+dx*LUNGE_V*DT*k,sz=F0.z+dz*LUNGE_V*DT*k;
        if(Math.hypot(q[0]-sx,q[1]-sz)<r+PR||otherLunge(h,iL+k,q,id))ok=false}
      if(ok)return{un:false,why:'b: a way out existed ('+nW+' wind frames)'}}}
  return{un:true,why:'b: no way out from the lane (bodies/walls/lanes)'};
}
function evalShot(h,hitIdx,sid){
  const sh=(j)=>(H(h,j).shots||[]).find(s=>s.id===sid);
  let iS=hitIdx;while(iS>0&&sh(iS-1))iS--;
  const ow=(sh(iS)||{}).ow;let gl=0;   // the shooter's glow before the shot counts as warning while the shooter (and so the glow) is inside the picture
  if(ow){for(let j=iS-1;j>=Math.max(0,iS-12);j--){const f=H(h,j).foes.find(q=>q.id===ow);if(f&&f.aim&&f.vis)gl++;else break}}
  const n=hitIdx-iS+gl;if(n<14)return{un:true,why:'a: shot visible only '+(n/30).toFixed(2)+' s'};
  for(let j=Math.max(iS,hitIdx-15);j<=hitIdx;j++){const s=sh(j);if(s&&!s.vis)return{un:true,why:'a: shot outside the picture'}}
  const iR=Math.min(hitIdx,iS-gl+8),P0=H(h,iR).P,last=sh(hitIdx)||sh(hitIdx-1)||sh(iS);
  const at=(j)=>{const s=sh(j);if(s)return[s.x,s.z];return[last.x+last.vx*DT*(j-hitIdx),last.z+last.vz*DT*(j-hitIdx)]};
  const T=Math.max(1,hitIdx-iR+2),half=Math.floor(T/2);
  for(const a of dirs)for(const b of dirs){let p=P0.slice(),ok=true;
    for(let k=1;k<=T&&ok;k++){p=step(h,iR+k,p,k<=half?a:b);const s=at(iR+k);if(Math.hypot(p[0]-s[0],p[1]-s[1])<.6||otherLunge(h,iR+k,p,-1))ok=false}
    if(ok)return{un:false,why:'b: a way out existed (shot)'}}
  return{un:true,why:'b: no way out of the shot (bodies/walls/lanes)'};
}
function evalMine(h,hitIdx,mid){
  const mn=(j)=>(H(h,j).mines||[]).find(m=>m.id===mid);
  let iS=hitIdx;while(iS>0&&mn(iS-1))iS--;
  const m0=mn(hitIdx)||mn(hitIdx-1)||mn(iS);if(!m0)return{un:true,why:'a: mine not seen in the history'};
  const n=hitIdx-iS;
  for(let j=Math.max(iS,hitIdx-15);j<=hitIdx;j++){const m=mn(j);if(m&&!m.vis)return{un:true,why:'a: mine outside the picture'}}
  if(n<14)return{un:true,why:'a: mine visible only '+(n/30).toFixed(2)+' s'};
  const iR=Math.min(hitIdx,iS+8),P0=H(h,iR).P,T=Math.max(1,hitIdx-iR+3),half=Math.floor(T/2);
  for(const a of dirs)for(const b of dirs){let p=P0.slice(),ok=true;
    for(let k=1;k<=T&&ok;k++){p=step(h,iR+k,p,k<=half?a:b);if(Math.hypot(p[0]-m0.x,p[1]-m0.z)<.86)ok=false}
    if(ok)return{un:false,why:'b: a way out existed (mine)'}}
  return{un:true,why:'b: no way round the mine (bodies/walls)'};
}
window.__ev={evalLunge,evalShot,evalMine,dirs,step,H,PS,PR,DT,AXp,AZp};
})()
"""

# ---------------------------------------------------------------- hand-made cases with known answers
CASE_JS="""()=>{
 const E=__ev,mk=(P,foes,shots)=>({P,foes,shots:shots||[]});
 const mkHist=(P,foes,srcStart,vis,extra)=>{ // 12 wind frames of the source, 12 lunge frames, others static
   const h=[];for(let j=0;j<40;j++){const w=j>=srcStart&&j<srcStart+15,l=j>=srcStart+15&&j<srcStart+27;
     h.push(mk(P,foes.map(f=>f.src?{...f,at:w?'wind':l?'lunge':undefined,vis:vis}:{...f})))}
   return h};
 const out={};
 // 1 free field: one foe winds up 2.4 m away in the open, all in the picture
 let P=[0,0],F=[{id:1,x:2.4,z:0,r:.5,src:true}];
 out.free=E.evalLunge(mkHist(P,F,5,true),5+15+3,1).un;
 // 2 ring closed: eight bodies in a ring at 1.0 m round the player, the source one of them
 F=[];for(let k=0;k<8;k++){const a=k*Math.PI/4;F.push({id:k+1,x:Math.sin(a)*1.0,z:Math.cos(a)*1.0,r:.5,src:k===0})}
 out.ring=E.evalLunge(mkHist([0,0],F,5,true),5+15+3,1).un;
 // 3 corner pocket: player in the corner, two bodies seal the two ways out along the walls, the source lunges from the diagonal
 P=[13.5,8.5];F=[{id:1,x:12.0,z:7.0,r:.5,src:true},{id:2,x:12.3,z:8.5,r:.5},{id:3,x:13.5,z:7.2,r:.5}];
 out.corner=E.evalLunge(mkHist(P,F,5,true),5+15+3,1).un;
 // 4 two lanes crossed in the open: two sources wind up at once from perpendicular sides, 2.4 m away
 P=[0,0];F=[{id:1,x:2.4,z:0,r:.5,src:true},{id:2,x:0,z:2.4,r:.5,src:true}];
 out.crossed=E.evalLunge(mkHist(P,F,5,true),5+15+3,1).un;
 // 5 a foe outside the picture winds up: the same free field but the source is not visible
 P=[0,0];F=[{id:1,x:2.4,z:0,r:.5,src:true}];
 out.outside=E.evalLunge(mkHist(P,F,5,false),5+15+3,1).un;
 return out}"""

# ---------------------------------------------------------------- the match simulator with recording, both counters and the dodge bot
SIM="""(seeds,diff,SLOPPY,WILD,DODGE,REACT,GRUNT)=>{const s=__swarm,P=s.players[0],E=__ev,R0=Math.random;let total=0,unavNew=0,unavOld=0,matches=0,lostRuns=0;const why={},rows=[],bySrc={};const AX=14,AZ=9;
 const safeAny=(P)=>{const sp=P.fast>0?11.5:7.6;for(let k=0;k<16;k++){const a=k*Math.PI/8,dx=Math.sin(a),dz=Math.cos(a);let ok=true;   /* the OLD counter, copied unchanged from unavoidable.py */
   for(let t=.1;t<=.5001&&ok;t+=.1){const px=Math.max(-AX,Math.min(AX,P.x+dx*sp*t)),pz=Math.max(-AZ,Math.min(AZ,P.z+dz*sp*t));
    for(const f of s.foes){const sx=px-f.x,sz=pz-f.z,d=Math.hypot(sx,sz)||1,v=(f.k?f.k.speed:3)*t,fx=f.x+sx/d*Math.min(v,d),fz=f.z+sz/d*Math.min(v,d);if(Math.hypot(px-fx,pz-fz)<(f.r||.5)+.35){ok=false;break}}
    if(!ok)break;for(const e of s.enemyShots){const ex=e.m.position.x+e.vx*t,ez=e.m.position.z+e.vz*t;if(Math.hypot(px-ex,pz-ez)<.6){ok=false;break}}}
   if(ok)return true}return false};
 let nid=1,sid=1;
 const snap=()=>({P:[P.x,P.z],foes:s.foes.filter(f=>!f.boss).map(f=>{f.__id||=nid++;return{id:f.__id,x:f.x,z:f.z,r:f.r||.5,at:f.at,aim:f.aimT>0,kind:f.kind,vis:s.onScreen(f.x,f.z,1)}}),
   mines:s.mines.map(m=>{m.__id||=sid++;return{id:m.__id,x:m.x,z:m.z,vis:s.onScreen(m.x,m.z,.2)}}),shots:s.enemyShots.map(e=>{e.__id||=sid++;if(e.from)e.from.__id||=nid++;return{id:e.__id,ow:e.from&&e.from.__id,x:e.m.position.x,z:e.m.position.z,vx:e.vx,vz:e.vz,vis:s.onScreen(e.m.position.x,e.m.position.z,1)}})});
 for(const seed of seeds){let a=seed*2654435761%2147483647||1;Math.random=()=>{a=a*16807%2147483647;return a/2147483647};
  s.start();s.setDifficulty(diff);s.ROOMS[1]={name:'SIM ROOM',grunt:GRUNT,gunner:Math.round(GRUNT/9),brute:4,sprinter:Math.round(GRUNT/9),th:1};
  s.clearField();s.room=1;P.dev=DODGE?'keys':'bot';P.lives=5;s.startRoom();P.alive=true;P.hits=3;P.inv=0;P.cash=0;P.lives=5;P.x=0;P.z=1.5;
  const hist=[];let t=0,ph=P.hits,pl=P.lives,safe=true,lost=false,wd=0,wx=0,wz=0,wild=false,mh=0;matches++;
  while(t<(DODGE?45:80)&&s.state==='play'&&(DODGE||s.queue.length||s.foes.length)){
   safe=safeAny(P);
   if(DODGE&&hist.length){ // dodge-only bot: acts on what the picture showed 0.25 s ago (8 frames), never shoots
     const d=hist[Math.max(0,hist.length-REACT)];let best=null,bs=-1e9;
     for(const dir of E.dirs){let x=P.x,z=P.z;for(let k=0;k<4;k++){x=Math.max(-E.AXp,Math.min(E.AXp,x+dir[0]*E.PS*E.DT*3));z=Math.max(-E.AZp,Math.min(E.AZp,z+dir[1]*E.PS*E.DT*3))}
      let sc=5;sc=Math.min(sc,(E.AXp-Math.abs(x))+1.5,(E.AZp-Math.abs(z))+1.5);
      for(const f of d.foes){if(!f.vis)continue;const dd=Math.hypot(x-f.x,z-f.z);
        if(f.at==='wind')sc=Math.min(sc,dd-(3.6+f.r));
        else if(f.at==='lunge'){const ux=P.x-f.x,uz=P.z-f.z;sc=Math.min(sc,dd-(f.r+PR0));}
        else sc=Math.min(sc,dd-(f.r+.35)-.2)}
      for(const m of d.mines){if(!m.vis)continue;sc=Math.min(sc,Math.hypot(x-m.x,z-m.z)-1.3)}
      for(const q of d.shots){if(!q.vis)continue;const rx=x-q.x,rz=z-q.z,sp=Math.hypot(q.vx,q.vz)||1,al=(rx*q.vx+rz*q.vz)/sp;if(al>0&&al<12){const lat=Math.abs(rx*q.vz-rz*q.vx)/sp;sc=Math.min(sc,lat-.9)}}
      if(dir[0]===0&&dir[1]===0)sc+=.15;if(sc>bs){bs=sc;best=dir}}
     P.x=Math.max(-E.AXp,Math.min(E.AXp,P.x+best[0]*E.PS*E.DT));P.z=Math.max(-E.AZp,Math.min(E.AZp,P.z+best[1]*E.PS*E.DT));
   }
   if(SLOPPY){if((wd-=1/30)<=0){wd=.2+Math.random()*.3;const q=Math.random()*6.283;wx=Math.sin(q);wz=Math.cos(q);wild=Math.random()<WILD;P.dev=wild?'keys':'bot'}if(wild){P.x=Math.max(-13.5,Math.min(13.5,P.x+wx*7.6/30));P.z=Math.max(-8.5,Math.min(8.5,P.z+wz*7.6/30))}}
   s.step(1/30,30);t+=1/30;hist.push(snap());if(hist.length>120)hist.shift();
   if(P.hits<ph||P.lives<pl){total++;if(!safe)unavOld++;
     // what hurt the player: the game itself names the cause (lastHit), the recorded history gives the warning
     const lh=s.lastHit,hi=hist.length-1,hP=hist[hi-1]||hist[hi];let src=null,r;
     const cause=lh?lh.cause:'unknown';
     if(cause==='lunge'&&lh.by&&lh.by.__id)src={k:'lunge',id:lh.by.__id,kind:lh.by.kind};
     else if(cause==='shot'){let bd=1e9,bid=null;for(const q of hP.shots){const d=Math.hypot(lh.by.x-q.x,lh.by.z-q.z);if(d<bd){bd=d;bid=q.id}}src=bid!==null?{k:'shot',id:bid}:{k:'shot?',id:0}}
     else if(cause==='mine'){let bd=1e9,bid=null;for(const q of hP.mines||[]){const d=Math.hypot(lh.by.x-q.x,lh.by.z-q.z);if(d<bd){bd=d;bid=q.id}}src=bid!==null?{k:'mine',id:bid}:{k:'mine?',id:0}}
     else src={k:cause,kind:lh&&lh.by&&lh.by.kind};
     if(src.k==='lunge')r=E.evalLunge(hist,hi,src.id);
     else if(src.k==='shot')r=E.evalShot(hist,hi,src.id);
     else if(src.k==='mine')r=E.evalMine(hist,hi,src.id);
     else if(src.k==='contact')r={un:true,why:'a: touched with no wind-up ('+src.kind+')'};
     else r={un:true,why:'a: no warning model for cause '+src.k};
     if(r.un)unavNew++;const key=src.k+(src.kind?':'+src.kind:'')+' | '+r.why.split(' (')[0];bySrc[key]=(bySrc[key]||0)+1;
     if(DODGE||r.un)rows.push({seed,t:+t.toFixed(2),src:src.k,kind:src.kind,un:r.un,why:r.why,wild:wild,old:!safe});
     if(P.lives<pl)lost=true;mh++}
   ph=P.hits;pl=P.lives}
  if(lost)lostRuns++}
 Math.random=R0;return {total,unavNew,unavOld,matches,lostRuns,bySrc,rows:rows.slice(0,60)}}"""
SIM=SIM.replace("PR0","E.PR")

_h.acquire('swarmbreak unavoidable2.py',9)
srv=S(('127.0.0.1',0),functools.partial(_h.H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
bad=[]
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    pg=b.new_context(viewport={'width':int(os.environ.get('VW','844')),'height':int(os.environ.get('VH','390'))}).new_page();pg.set_default_navigation_timeout(120000);pg.set_default_timeout(580000)
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/"+('?contact=1' if CONTACT else ''));pg.wait_for_function('window.__swarm',timeout=90000);pg.wait_for_timeout(1500)
    pg.evaluate(EV)
    if CASES:
        r=pg.evaluate(CASE_JS);print('hand-made cases (True = counter says UNAVOIDABLE):',r)
        want={'free':False,'ring':True,'corner':True,'crossed':False,'outside':True}
        for k,v in want.items():
            ok=r[k]==v;print(('ok   ' if ok else 'FAIL ')+k+' expected '+('unavoidable' if v else 'fair'))
            if not ok: bad.append(k)
        # the real-camera view is proven in view-check.py (needs a running match); here only the hand-made histories
        b.close()
    else:
        pg.evaluate("__swarm.pickMode('campaign')");pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
        for _ in range(60):
            if pg.evaluate("['gunner','brute','grunt','sprinter'].every(k=>__swarm.pool(k).length>0)"):break
            pg.wait_for_timeout(1000)
        pg.wait_for_function('__swarm.fxReady',timeout=90000);pg.evaluate('__swarm.fxOff=true;__swarm.pause()')
        tot=dict(total=0,unavNew=0,unavOld=0,matches=0,lostRuns=0);by={};rows=[]
        for i in range(0,N,10):
            r=pg.evaluate("(a)=>("+SIM+")(...a)",[list(range(1+SEED0+i,min(N,i+10)+1+SEED0)),'normal',SLOPPY,float(WILD),DODGE,int(os.environ.get('REACT','8')),int(os.environ.get('GRUNT','130'))])
            for k in tot: tot[k]+=r[k]
            for k,v in r['bySrc'].items(): by[k]=by.get(k,0)+v
            rows+=r['rows']
        tot['hits_per_match']=round(tot['total']/max(1,tot['matches']),2)
        tot['unavoidable_NEW_share']=round(tot['unavNew']/max(1,tot['total']),4);tot['unavoidable_OLD_share']=round(tot['unavOld']/max(1,tot['total']),4)
        print('by source and verdict:',dict(sorted(by.items(),key=lambda x:-x[1])))
        for x in rows[:40]: print('  hit',x)
        print(json.dumps({**tot,'mode':'contact-build' if CONTACT else 'dodge-bot' if DODGE else ('wild=%s'%WILD if SLOPPY else 'careful bot')}))
        open(os.environ.get('OUT',SHOTS+'/smashed-unavoidable2.json'),'w').write(json.dumps({**tot,'by':by}))
        b.close()
finally:
    srv.shutdown();_h.release()
if bad: print('FAILED',bad);sys.exit(1)
