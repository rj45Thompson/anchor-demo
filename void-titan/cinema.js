// BossRipperPro - the camera director and the intros (UC-SBF14, UC-SBF15 step 4, UC-SBF16 step 1).
// Own code, built for this game. view.js builds it once (createCinema) and, every fight frame, asks it where the camera goes.
// Everything here is the VIEW: the fight (sim.js) never waits for it and online play stays in step, because it only reads the
// state it is handed and never writes any. Slow motion is a scale on the view's own clock, not on the sim.
//  - push-in on a super (fx 'ab', slot 2) and a gentler one on a banner ('w'), a punch toward big impacts ('k', 'f'),
//    a boss-intro dolly that follows the sim's own intro timer, a slow-motion orbit kill cam while the boss dies, a subtle handheld drift.
//  - the heroes never leave the frame: every pose is eased back toward the plain fight camera until every living hero (and the
//    boss's head, if the plain camera shows it) projects inside the screen.
//  - prefers-reduced-motion: half punch, no slow motion, no drift, no title flight.
//  - the boss intro card + its three story.json lines, and the title flight past the six stages with the logo slam.
import * as THREE from 'three';
import {BOSSES,bossDef,REST,ARENA,ROSTER} from './sim.js';
import {sfx} from './sfx.js';
import {save} from './save.js';
import {createFrameRig,CAMCFG,headShareFor,SHORT_H} from './camera.js';   // UC-SBF27: the dynamic fight camera (pure framing maths)

const SEEN_BOSS='sbf-intro-seen',SEEN_TITLE='sbf-title-seen';
// the title flight (UC-SBF16 step 1), a short story told in five beats with story.json titleIntro as its captions, then the logo (under the 20 s limit):
//  void  0.0-3.4   the empty walkway over the Void, the camera sinks toward it          "Long ago, the Void started growing bosses."
//  bosses 3.4-9.4  five bosses rise one after another on their own stages, name shown  "The way a damp basement grows mould." / "So every few years..."
//  crew  9.4-14.0  four heroes drop onto the walkway and face the camera                 "This is the fourth time. Nobody remembers the first three."
//  last  14.0-18.6 the Colossus rises behind them; the camera is behind the heroes        "And the last boss is owed an entire universe."
const B_VOID=3.4,B_MONT=9.4,B_CREW=14.0,FLIGHT=18.6,MONT=['champion','knight','seraph','sovereign','vharaxis'],MSEG=(B_MONT-B_VOID)/MONT.length;
const CAPS=[[.4,3.2],[3.7,6.4],[6.6,9.3],[10.2,13.8],[14.6,18.4]];   // when each titleIntro line shows, seconds
const CREW=[0,1,2,4],CREW_X=[-4.5,-1.5,1.5,4.5],CREW_Z=.4;           // Storm, Blade, Frost, Aegis: open from the start
const CAP_AT=.9,CAP_LEN=2.0,CARD_AT=.95,CARD_LEN=3.2,HEAD_UP=7,NAME_LEN=1.8,INTRO_TILT=9,INTRO_AIM=25;  // a boss intro: the name card, then each of three lines about 2 s
// the card waits for the projector disc (projector.js) to finish its 1.0 s descent through the top of the frame, and leaves before it rises at 3.3 s
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const store=(k,v)=>{const f=save.data.story.flags;if(v===undefined)return k in f?f[k]:null;f[k]=String(v);save.save('seen '+k)};   // the "seen" marks live in the save (save.js)

export function createCinema(c){
 const {camera,CAM,reduce,coarse,headW,bossSpan,atm,loadBoss,mine}=c;
 const P=new THREE.Vector3(),L=new THREE.Vector3(),P0=new THREE.Vector3(),L0=new THREE.Vector3(),T=new THREE.Vector3(),Q=new THREE.Vector3(),W=new THREE.Vector3();
 let hold=0,lastHold=-9,clock=0,punch=0,push=null,minor=null,lastS=null,ts=1,wasIntro=false,swell=0,story=null,baseZoom=1;
 fetch('story.json').then(r=>{if(!r.ok)throw new Error('story.json '+r.status);return r.json()}).then(j=>{story=j}).catch(e=>console.error('cinema: no story lines for the boss intros',e));

 /* ---------------- overlay ---------------- */
 const root=document.createElement('div');root.id='cinema';root.innerHTML='<div class="cinCard"><div class="cinKick"></div><div class="cinName"></div></div><div class="cinCap"></div><div class="cinFlash"></div><div class="cinHint"></div>';
 document.body.appendChild(root);
 const el={card:root.querySelector('.cinCard'),kick:root.querySelector('.cinKick'),name:root.querySelector('.cinName'),cap:root.querySelector('.cinCap'),flash:root.querySelector('.cinFlash'),hint:root.querySelector('.cinHint')};

 /* ---------------- boss intro (UC-SBF15 step 4) ---------------- */
 let intro=null;   // {id,t,lines,canSkip,skipped}
 const seenList=()=>(store(SEEN_BOSS)||'').split(',').filter(Boolean);
 function startIntro(id){
  const def=bossDef(id),sb=story&&story.bosses&&story.bosses[id],seen=seenList();
  // design-remembered (Hades): from the second visit on, a boss's first line is that he knows you
  const tk='tries.'+id,tries=(+store(tk)||(seen.includes(id)?1:0))+1;store(tk,tries);
  const again=['','','Back again.','Back again. That makes three.','Back again. You do not learn.'][Math.min(tries,4)];
  intro={id,t:0,lines:sb?(again?[again,...sb.intro.slice(1)]:sb.intro):[],canSkip:seen.includes(id),skipped:false,title:sb?sb.title:''};document.body.classList.add('cin-intro');
  if(!seen.includes(id)){seen.push(id);store(SEEN_BOSS,seen.join(','))}
  el.kick.textContent=intro.title;el.name.textContent=(def.mega?'MEGA BOSS · ':'')+def.n.toUpperCase();el.hint.textContent=intro.canSkip?'TAP OR PRESS ANY KEY TO SKIP':'';
  root.classList.add('cinOn')}
 function endIntro(){intro=null;document.body.classList.remove('cin-intro');root.classList.remove('cinOn','showName','showCap');el.hint.textContent='';placeCard(false)}
 // aaa-center-stack (boss-namecard-overlap): the card gets its own lane under the boss bar (name, HP bar, chips, team row), measured every frame
 // because chips can add a row; while it shows, move banners (#warn) drop below it so the three never sit on each other
 function placeCard(on){const bar=document.getElementById('bossbar'),r=on&&bar?bar.getBoundingClientRect():null;
  if(!r||!r.height){el.card.style.top='';document.body.classList.remove('cin-card');return}
  let top=r.bottom+6;if(innerWidth/innerHeight<.9){const pr=document.getElementById('party');const q=pr&&pr.getBoundingClientRect();if(q&&q.height)top=Math.max(top,q.bottom+8);const ch=document.getElementById('coinhud'),cq=ch&&!ch.hidden&&ch.getBoundingClientRect();if(cq&&cq.height)top=Math.max(top,cq.bottom+6)}   // upright: the lane also starts under the hero plate and the coins, which hang lower than the boss bar
  el.card.style.top=Math.round(top)+'px';document.body.style.setProperty('--cinWarnTop',Math.round(el.card.getBoundingClientRect().bottom+8)+'px');document.body.classList.add('cin-card')}
 function tickIntro(dt,b){if(!intro)return;intro.t+=dt;const t=intro.t,n=intro.lines.length;
  if(!intro.canSkip&&t>1.5){intro.canSkip=true;el.hint.textContent='TAP OR PRESS ANY KEY TO SKIP'}   // first sight: the story plays, but a skip is offered after 1.5 s (G-bossripper-1)
  if(intro.nameT==null&&t>=CARD_AT&&(!b||b.rise+(b.hy||(b.h||30)*.41)>=HEAD_UP))intro.nameT=t;   // the name stands when the boss's head is up in the picture (it used to show at 0.95 s, with the boss still under the floor)
  const nameOn=intro.nameT!=null&&t<intro.nameT+NAME_LEN;root.classList.toggle('showName',nameOn);placeCard(nameOn);
  const i=Math.floor((t-CAP_AT)/CAP_LEN),inCap=t>=CAP_AT&&i<n;
  if(inCap){const line=intro.lines[i];if(el.cap.textContent!==line)el.cap.textContent=line;const u=(t-CAP_AT)-i*CAP_LEN;root.classList.toggle('showCap',u<CAP_LEN-.25)}else root.classList.remove('showCap');
  if(t>CAP_AT+n*CAP_LEN)endIntro()}
 function skip(){
  if(intro&&intro.canSkip){intro.skipped=true;endIntro()}
  if(fl&&fl.on&&fl.t<FLIGHT){fl.t=FLIGHT;document.body.classList.add('cin-fast')}}   // skipped: the finished title at once (no slam, no fade from grey)
 addEventListener('keydown',skip);addEventListener('pointerdown',skip);

 /* ---------------- events from the fight ---------------- */
 function event(ev){atm.event(ev);const k=ev[0],a=ev[1];
  const own=(k==='ab'||k==='crit')&&mine(a);   // clear-view: only your own hero's moves take the camera (five heroes cut it every few seconds)
  if(k==='ab'&&ev[2]===2&&own)push={id:a,t:0};
  if(k==='ab'&&own)specialAngle(a,ev[2]);   // UC-SBF28 3: a special or a super gets its own framed angle
  else if(k==='crit'&&own)critBeat(a,ev[2],ev[3]);   // UC-SBF28 2: the crit beat (the number is view.js's)
  else if(k==='w'&&/^phase|BROKEN|STAGGER|SHATTER/i.test(a+' '+(ev[2]||''))&&lastS&&lastS.ph==='play'&&lastS.b.state!=='intro'&&!intro&&!(push&&push.t<.6)&&!minor)minor={t:0};
  else if(k==='k'&&a>=.7)punch=Math.min(1.3,punch+a*.6*(reduce?.5:1));
  // hit-stop (AAA backlog hit-stop): the sim gives every impact its hold in seconds as the event's second number (fx(S,'k',amount,hold),
  // 0.03-0.12 s, written into sim.js long ago and never used). The VIEW holds; the sim and online play never pause.
  // Only heavy impacts (hold >= 0.06 s) and at most one hold per 0.6 s: every small hit held the view 7 % of the time in a 3-hero fight (measured), choppy in co-op.
  if(k==='k'&&ev[2]>=.06&&clock-lastHold>1.2){hold=Math.min(.05,ev[2]);lastHold=clock}   /* RJ 12-13: the freeze on a hit read as laggy controls */
  else if(k==='f')punch=Math.min(1.3,punch+.4*(reduce?.5:1))}

 /* ---------------- slow motion: the view's own clock ---------------- */
 function scale(S,dt){if(hold>0){hold-=dt;return 0}const b=S&&S.b;let want=1;if(!reduce&&b&&S.ph==='play'&&b.state==='dying'&&b.st<3.4)want=.3;
  if(beat&&beat.slow&&beat.t<CRIT_SLOW){ts=.3;return dt*ts}   // UC-SBF28 2: about 0.25 s at 30 % on the VIEW's clock (the sim never waits, online stays in step)
  ts+=(want-ts)*Math.min(1,dt*(want<ts?10:3));return dt*ts}

 /* ---------------- the heroes never leave the frame ---------------- */
 const pts=[];
 function inFrame(S,head){camera.position.copy(P);camera.up.set(Math.sin(roll),Math.cos(roll),0);camera.lookAt(L);camera.up.set(0,1,0);camera.updateMatrixWorld(true);   // UC-SBF28 3: with the dutch tilt's roll, so a rolled corner cannot hide a hero
  for(const p of pts){W.copy(p).project(camera);if(Math.abs(W.x)>.93||W.y<-.94||W.y>.94||W.z>1)return false}
  if(head){W.copy(head).project(camera);if(Math.abs(W.x)>1.04||W.y>1.04)return false}return true}
 function frame(S,dt,rdt,o){
  lastS=S;clock+=rdt;const b=S.b,mx=o.mx;
  // the plain fight camera (what view.js always did; Options > Camera: Fixed keeps it, UC-SBF27 1b)
  P0.set(mx,CAM.y,CAM.z);L0.set(mx*.6,CAM.ly,CAM.lz);
  dynFrame(S,rdt,o);   // UC-SBF27: or the dynamic frame replaces it; every cinematic below blends from this base (step 4)
  // boss intro: starts when the sim's intro state starts (local or online), follows its timer
  const isIntro=S.ph==='play'&&b.state==='intro';if(isIntro&&!wasIntro){if(intro)endIntro();startIntro(b.id)}if(!isIntro&&wasIntro&&intro&&intro.t<1)endIntro();wasIntro=isIntro;
  tickIntro(rdt,b);
  const introT=intro?intro.t:0;swell=intro?clamp(sstep(0,1.2,introT)*(1-sstep(3.2,6.8,introT))):swell*Math.pow(.2,rdt);
  const head=headW();const hv=W.copy(head).project(camera);const headSeen=Math.abs(hv.x)<1&&hv.y<1&&hv.y>-1;const headP=headSeen?head.clone():null;
  pts.length=0;for(const h of S.h)if(!h.down)pts.push(new THREE.Vector3(h.x,h.y+1.7,0),new THREE.Vector3(h.x,0,0));
  P.copy(P0);L.copy(L0);
  // 1 the boss-intro dolly: from low and far, looking up at the rising boss, to the fight camera
  if(isIntro&&!(intro&&intro.skipped)){const e=sstep(0,1,b.st/3.2),e2=e*e*(3-2*e);Q.set(mx,2.0,31);T.set(0,Math.max(9,head.y*.55),-22);P.lerpVectors(Q,P,e2);L.lerpVectors(T,L,e2);
   if(camera.aspect>=1&&innerHeight<=SHORT_H){   // sideways: tilt until the deck's front edge stands at 93 % of the height (no black band under the deck, whatever the boss), eased away as the fight camera takes over
    const dz=P.z-3.5,dy=P.y-0,hl=Math.hypot(L.x-P.x,L.z-P.z)||1,phi=Math.atan2(-dy,dz),th=phi+Math.atan(.86*Math.tan(camera.fov*Math.PI/360)),need=P.y+Math.tan(th)*hl,w=1-sstep(.8,1,e);L.y+=(need-L.y)*w}}
  // 2 a super: push in on the hero who cast it (the other heroes keep the frame honest, see the loop below)
  let kPush=0;
  if(push){push.t+=rdt;const t=push.t;kPush=(sstep(0,.25,t)*(1-sstep(.8,1.7,t)));const h=S.h.find(x=>x.id===push.id);
   if(!h||t>1.7)push=null;else{const hx=h.x;Q.set(hx*.78+mx*.2,4.1,9.2);T.set(hx*.5,3.6,-7);P.lerp(Q,.6*kPush);L.lerp(T,.6*kPush)}}
  else if(minor){minor.t+=rdt;const t=minor.t,km=sstep(0,.2,t)*(1-sstep(.5,1.2,t));if(t>1.2)minor=null;else{Q.set(mx*.7,5.0,12.4);P.lerp(Q,.4*km);L.y+=.3*km}}
  // UC-SBF28 2/3: the crit beat's cut and a special's framed angle, blended on the dynamic frame like the push above; a dutch tilt rolls the up vector
  if(camera.aspect<.9){beat=null;ang=null}   // upright: no angled crit shots or dutch tilts, the picture stays steady
  roll=0;if(S.ph==='play'&&b.state!=='intro'&&b.state!=='dying'){for(const A of [beat,ang])if(A){A.t+=rdt;const w=A.w(A.t);if(A.t>A.len){if(A===beat)beat=null;else ang=null;continue}
    const h=S.h.find(x=>x.id===A.id);if(!h)continue;angleShot(A.kind,h,S,head);P.lerp(Q,w*A.k);L.lerp(T,w*A.k);roll+=A.roll*w}}else{beat=null;ang=null}
  // UC-SBF28 3: a gentle push-in while the boss winds up (its telegraph shows): the camera leans in a little, and eases back after
  windup+=(((b.tele!=null||(b.eye||0)>.5)&&S.ph==='play'&&!S.vs&&dynOn()?1:0)-windup)*(1-Math.exp(-2*rdt));if(windup>.002){Q.copy(L).sub(P).normalize();P.addScaledVector(Q,windup*(camera.aspect<.9?.2:.9));L.y+=windup*.15}
  // 3 the kill cam: while the boss dies, a slow orbit round the middle of the fight
  if(S.ph==='play'&&b.state==='dying'&&!reduce){const u=clamp(b.st/4.2),w=sstep(0,.5,b.st)*(1-sstep(3.7,4.2,b.st));const ang=(b.id.length%2?-1:1)*(.15+.8*u*u*(3-2*u)*.9);
   T.set(0,6+Math.max(0,head.y-6)*.35,-11);Q.set(T.x+Math.sin(ang)*25,3.2+u*3.6,T.z+Math.cos(ang)*26);P.lerp(Q,.85*w);L.lerp(T,w)}
  // 4 a punch toward a big impact
  punch*=Math.pow(.03,rdt);if(punch<.003)punch=0;P.z-=punch*1.1;P.y-=punch*.12;
  // 4b RJ 12-18 "we are not a 2D game": the camera slowly swings round the fight on a wide arc, higher and lower, so the arena and the boss read as a 3D room.
  // Only while the plain dynamic camera is in charge (not in the boss intro, a beat or angle, the kill cam, Fixed or reduced motion); inFrame below still eases it back if a hero would leave the screen.
  {const on=S.ph==='play'&&!isIntro&&b.state!=='dying'&&!push&&!beat&&!ang&&!minor&&dynOn()&&!S.vs&&camera.aspect>=.9;orbit+=((on?1:0)-orbit)*(1-Math.exp(-1.4*rdt));
   if(orbit>.002){const sw=Math.sin(clock*.19),sw2=Math.sin(clock*.071+1.3);P.x+=sw*9*orbit;P.z-=(1-Math.cos(clock*.19))*1.8*orbit;P.y+=(1.6+sw2*1.8)*orbit;L.x+=sw*-1.2*orbit}}
  // 5 the handheld drift (not with reduced motion)
  if(!reduce){const a=.06;P.x+=(Math.sin(clock*.71)+Math.sin(clock*1.9)*.4)*a;P.y+=(Math.sin(clock*.93+1)+Math.sin(clock*2.3)*.3)*a*.7;L.x+=Math.sin(clock*.53+2)*.05;L.y+=Math.sin(clock*.67)*.04}
  // the heroes never leave the frame: ease the whole pose back toward the plain camera until they are all in (and the boss's head, if the plain camera shows it)
  const Pt=P.clone(),Lt=L.clone();let s=1;
  const roll0=roll;for(const k of [1,.75,.5,.3,.15,0]){s=k;roll=roll0*k;P.lerpVectors(P0,Pt,k);L.lerpVectors(L0,Lt,k);if(inFrame(S,headP))break}   // the roll eases back with the pose
  camera.position.set(P.x+o.sx,P.y+o.sy,P.z);camera.up.set(Math.sin(roll),Math.cos(roll),0);camera.lookAt(L);camera.up.set(0,1,0);
  const z=1+punch*.035;if(Math.abs(z-camera.zoom)>.0005){camera.zoom=z;camera.updateProjectionMatrix()}
  state.fit=s}
 /* ---------------- UC-SBF28: the crit beat and the special angles (polish/UC_CRITS.md) ---------------- */
 // Angles are poses relative to the hitter, blended onto the dynamic frame with a weight; the heroes-in-frame loop below still eases any pose back
 // until every live hero is on screen (UC-SBF28 2a, phones). Camera: Fixed and reduced motion turn the cuts and the slow motion off; the number stays.
 const CRIT_GAP=3,CRIT_SLOW=.25,ANG_GAP=2.5,ANGLES=['dutch','low','shoulder'];let beat=null,ang=null,lastBeat=-9,lastAng=-9,roll=0,windup=0,orbit=0,nCrit=0,nBeat=0;
 const dynOn=()=>camMode()!=='fixed'&&!reduce;
 const hash=s=>{let x=2166136261;for(let i=0;i<s.length;i++){x^=s.charCodeAt(i);x=Math.imul(x,16777619)}return x>>>0};
 // a quick cut in (0.08 s), a hold, a smooth return (0.4 s)
 const cutW=(a,b,c)=>t=>sstep(0,a,t)*(1-sstep(b,c,t));
 function critBeat(id,x,y){nCrit++;if(!dynOn()||clock-lastBeat<CRIT_GAP||!lastS||lastS.ph!=='play')return;lastBeat=clock;
  beat={id,t:0,len:.95,k:.8,slow:true,kind:['low','threequarter','dolly'][(id+nBeat++)%3],w:cutW(.08,.55,.95),roll:0}}
 function specialAngle(id,slot){if(!dynOn()||beat||!lastS||lastS.ph!=='play'||clock-lastAng<ANG_GAP)return;const h=lastS.h.find(x=>x.id===id);if(!h)return;
  const kind=ANGLES[hash(ROSTER[h.ch].n+':'+slot)%ANGLES.length];lastAng=clock;   // the same move always gets the same angle
  ang={id,t:0,len:slot===2?1.7:1.15,k:slot===2?.45:.55,kind,w:cutW(.18,slot===2?1.1:.6,slot===2?1.7:1.15),roll:kind==='dutch'?(hash(ROSTER[h.ch].n)%2?.13:-.13):0}}
 // writes the angle's camera position into Q and its look-at point into T
 function angleShot(kind,h,S,head){const hx=h.x,hy=h.y||0,V=S.vs;let fx=0,fn=0;for(const o of S.h)if(o.id!==h.id&&!o.down){fx+=o.x;fn++}
  const foeX=V?(fn?fx/fn:0):head.x,side=Math.sign(hx-foeX)||1;   // the side away from what the hitter fights
  // the crit cuts keep the dynamic frame's distance (so the other fighters stay in) and change where it looks from
  if(kind==='low'){Q.set(P0.x*.6+hx*.4,.55,P0.z*.95);T.set(P0.x*.5+hx*.5,hy+3.2+P0.z*.12,L0.z)}   // from the deck, looking up past the hitter at the boss
  else if(kind==='threequarter'){Q.set(hx+side*P0.z*.45,P0.y+.8,P0.z*.9);T.set(hx-side*1.2,hy+1.8,L0.z*.5)}   // swung round to the hitter's outer side
  else if(kind==='dolly'){Q.set(hx*.7+P0.x*.3,hy+2.4,P0.z*.62);T.set(hx,hy+1.7,L0.z)}   // in on the hitter
  else if(kind==='shoulder'){Q.set(hx+side*1.8,hy+2.9,5.2);if(V)T.set(foeX,1.6,-2);else T.set(head.x*.3+hx*.2,Math.max(4,head.y*.6),head.z*.5)}
  else{Q.set(hx*.7+P0.x*.3,P0.y-.6,P0.z*.8);T.set(hx*.6+L0.x*.4,L0.y+.4,L0.z)}}   // dutch: a slight push toward the hitter; the roll does the rest
 /* ---------------- UC-SBF27: the dynamic frame (camera.js does the maths) ---------------- */
 const rigCfg={...CAMCFG},rig=createFrameRig(rigCfg),FP=[],SLOPE=(CAM.ly-CAM.y)/(CAM.z-CAM.lz);let leadX=0,dyn=null,headY=null,dynThrown=false;
 const camMode=()=>save.data.settings&&save.data.settings.camera==='fixed'?'fixed':'dynamic';
 const fp=(x,y,z,w,more)=>{FP.push(more?{x,y,z,w,...more}:{x,y,z,w})};
 // upright: the share of the screen's height the thumb controls cover, from the bottom edge; the floor (and every warning on it) stays above that band
 let bandN=0,bandV=.2;const bandShare=()=>{if(--bandN<=0){bandN=20;let top=innerHeight;for(const e of document.querySelectorAll('.ctl'))if(e.offsetParent){const r=e.getBoundingClientRect();if(r.height)top=Math.min(top,r.top)}bandV=Math.max(.12,Math.min(.4,(innerHeight-top)/innerHeight+.03))}return bandV};
 function dynFrame(S,rdt,o){
  if(camMode()==='fixed'||S.ph==='select'||!S.h){rig.drop();dyn=null;return}
  const V=S.vs,b=S.b;FP.length=0;
  // UC-SBF27 1 / 3: every live fighter (feet and head); in versus the gone and the rung-out leave the frame
  const out=V?new Set(V.h.filter(v=>v[7]||v[9]).map(v=>v[0])):null;let vx=0,n=0;
  const hw0=!V&&b&&b.gp&&camera.aspect<.9?1.1:.5;   // a held hero's body is wider on screen (he is zoomed in): keep a whole body width inside the margins
  let thrown=false;for(const h of S.h){if(V?out.has(h.id):h.down)continue;const y=h.y||0;fp(h.x,y-.1,0,hw0);fp(h.x,y+1.9,0,hw0);vx+=h.vx||0;n++;
   if(!V&&Math.abs(h.vx||0)>9&&y>.2){thrown=true;const tx=h.x+h.vx*.35,ty=y+Math.max(0,Math.min(h.vy||0,9))*.2;fp(tx,ty-.1,0,.3);fp(tx,ty+1.9,0,.3)}}   // a hero thrown by the boss: the frame also holds where he is about to be, and may zoom out for that half second
   dynThrown=thrown;
  // UC-SBF27 1: the boss's readable body (its head: the eyes and lasers) is held but does not pull the centre; its live attack area pulls a little
  if(!V&&b){const H=headW();headY=headY==null||!rig.live?H.y:headY+(H.y-headY)*(1-Math.exp(-rdt));const bb=innerHeight<=SHORT_H?document.getElementById('bossbar'):null;fp(H.x,headY+1.5,H.z,0,{s:headShareFor(bb?bb.getBoundingClientRect().bottom:0,innerHeight),soft:1});   // fight-head-under-bar   // the head's breathing is eased out, so the frame does not breathe with it
   // an upright screen: the whole boss, left to right and up to its crown, must be in the picture (a wide or tall boss cut off at the edge was the weakest thing about upright)
   if(camera.aspect<.9){const sp=bossSpan();if(sp){const m=(sp.x0+sp.x1)/2,hw=Math.min((sp.x1-sp.x0)*.36,7);   // the body, not every tip of staff and cape: three quarters of the width must show, so the zoom does not shrink the hero to a thumb
   const heldB={s:.97,soft:1};   // while he holds a hero (colossus) the whole body counts: the camera backs off until his hand and the hero are both whole
   fp(m-hw,sp.top*.5,sp.z,0,heldB);fp(m+hw,sp.top*.5,sp.z,0,heldB);fp(m,sp.top,sp.z,0,heldB);fp(m,sp.top*.45,sp.z,.5,{s:.97,soft:1})}}   // the last point pulls the centre up toward the boss, which sets the heroes lower in the picture
   const AS=camera.aspect<.9||(coarse&&camera.aspect>=1&&innerHeight<=SHORT_H&&n<=1&&(b.h||0)>=38)?{soft:1}:null;   // (the Mega Boss on a phone on its side: its attack areas are held when they fit, they never push the hero below 90 px)
     // upright: a boss attack area is held when it fits, but never costs a hero the frame
   const area=(x,w)=>{const r=Math.min(w/2,3);fp(x,0,0,.4,AS);if(r>0){fp(x-r,0,0,0,AS);fp(x+r,0,0,0,AS)}};
   if(b.tele!=null)area(b.tele,1);if(b.beam)area(b.beam[1],(b.beam[2]||.5)*2);if((b.nova||0)>.05)area((b.side||1)*(ARENA+1)/2,ARENA+1);
   for(const z of S.z||[])if(z[6]==='boss')area(z[1],z[2]||1);
   for(const p of S.p||[])if(p[10]==='boss')area(p[1],1.5)}
  const tV=Math.tan(camera.fov*Math.PI/360),tX=tV*camera.aspect,pad=o.sidePad??5.2;
  // UC-SBF27 5: on a touch screen the side controls take the screen edges, so the side margin grows with the side padding
  const land=camera.aspect>=1,mX=coarse&&land?Math.max(CAMCFG.margin,.6*pad/(ARENA+pad)):camera.aspect<.9?.2:CAMCFG.margin,mB=coarse?(innerHeight<=SHORT_H?.24:camera.aspect<.9?bandShare():.16):CAMCFG.margin;   // on a short phone the skill buttons sit over the lower fifth: the feet stay above them   // portrait: the controls are under the fight, not at the frame's sides
  const bounds=V?{x0:-V.bx,x1:V.bx,y0:V.bb,y1:V.bt}:{x0:-(ARENA+pad+3),x1:ARENA+pad+3,y0:-Infinity,y1:Infinity};   // no floor on the frame: with a tall boss (colossus) the fit needs a far zoom and the old floor at y -1.6 lifted the whole frame until the heroes' feet sat on the bottom edge, behind the buttons   // UC-SBF27 3: the blast zones; a boss fight: the walkway's span, never below the deck
  // UC-SBF27 1a: one fighter zooms in less
  const dMin0=CAM.z*(n<=1?CAMCFG.dSoloFrac:CAMCFG.dMinFrac),dMin=(coarse&&camera.aspect>=.9&&n>=2)?Math.max(dMin0,innerHeight/(75*tV)):dMin0,   // two on one phone, sideways: the frame never closes in past a 75 px hero, so both stay between the two pads
  dMax=(V?CAMCFG.dFarVs:Math.min(CAMCFG.dFar,CAM.z*CAMCFG.dMaxFrac))*(camera.aspect<1?Math.min(2,Math.pow(1/camera.aspect,.8)):1);   // versus has no boss behind the plane to lose in the fog
  // the lead: a low-passed share of the group's velocity (a flip of the stick does not jerk the frame)
  // upright: a hero stays in the middle 70 % of the width, even when the spring lags (the hard edge pushes at the same line), and a lone hero stays readable: at least 110 px tall at 390 wide (100 at 360)
  rigCfg.marginHard=camera.aspect<.9?.21:CAMCFG.marginHard;rigCfg.wPan=camera.aspect<.9?9:CAMCFG.wPan;rigCfg.panMax=camera.aspect<.9?24:CAMCFG.panMax;let dMaxU=dMax;if(camera.aspect<.9){const px=n<=1?Math.max(100,Math.min(110,100+(innerWidth-360)/3)):80;dMaxU=dynThrown?dMax:Math.min(dMax,innerHeight/((b&&b.gp?.2*innerHeight:px)*tV))}else if(b&&b.gp){dMaxU=Math.min(dMax,innerHeight/(.2*innerHeight*tV))}
  if(coarse&&camera.aspect>=1&&innerHeight<=SHORT_H&&n<=1&&b&&(b.h||0)>=38)dMaxU=Math.min(dMaxU,innerHeight/(140*tV));   // the Mega Boss on a phone on its side: the one hero stays at least 90 px high (he was 50; cap 140: the picture settles 15-40 % short of the cap), the boss may be cut off at the top   // sideways too: a held hero is at least a fifth of the picture high (78 px on a phone on its side)   // a held hero is at least a fifth of the picture high; the boss may be cut off
  const mv=n?vx/n:0,want=Math.abs(mv)<CAMCFG.leadDead?0:Math.max(-CAMCFG.leadMax,Math.min(CAMCFG.leadMax,(mv-Math.sign(mv)*CAMCFG.leadDead)*CAMCFG.lead));leadX+=(want-leadX)*(1-Math.exp(-CAMCFG.leadRate*rdt));   // a melee's back-and-forth (under leadDead) does not swing the frame
  if(!rig.live)rig.reset({cx:o.mx,cy:CAM.y+SLOPE*CAM.z,d:CAM.z});   // the first frame starts from the fixed camera and glides
  dyn=rig.step(FP,{tX,tV,mX,mT:CAMCFG.marginTop,mB,dMin,dMax:dMaxU,bounds,lead:[leadX,0],cx0:o.mx,cy0:CAM.y},rdt);
  P0.set(dyn.cx,dyn.cy-SLOPE*dyn.d,dyn.d);L0.set(dyn.cx,P0.y+SLOPE*(dyn.d-CAM.lz),CAM.lz)}
 const state={fit:1,get cam(){return dyn},get camMode(){return camMode()},get beat(){return beat},get angle(){return ang},get roll(){return roll},get windup(){return windup},get crits(){return nCrit},get hold(){return hold},get intro(){return intro},get swell(){return swell},get punch(){return punch},get slow(){return ts},get push(){return push},get flight(){return fl}};

 /* ---------------- title intro (UC-SBF16 step 1) ---------------- */
 let fl=null,ready=false,crewReady=false,crewAsked=false;
 function startFlight(){fl={on:true,t:0,slammed:false};document.body.classList.add('cin-fly');root.classList.add('fly');el.hint.textContent='TAP OR PRESS ANY KEY TO SKIP';
  Promise.all([...MONT,'colossus'].map(id=>loadBoss(id))).then(()=>{ready=true}).catch(e=>{console.error('cinema: a boss model failed to load, the title flight is off',e);end(false)})}
 // one-lobby: the page opens on the arcade's front door; the flight is Boss Ripper's, asked for the first time its cabinet is used (hub.js)
 function introDue(){const due=!store(SEEN_TITLE)&&!reduce;if(!store(SEEN_TITLE))store(SEEN_TITLE,'1');return due}
 function end(slam){if(!fl||!fl.on)return;fl.on=false;document.body.classList.remove('cin-fly');root.classList.remove('fly','showCap','showName');el.hint.textContent='';store(SEEN_TITLE,'1');if(slam)doSlam()}
 function doSlam(){fl.slammed=true;document.body.classList.add('cin-slam');root.classList.add('flash');
  try{sfx.play('slam');setTimeout(()=>sfx.play('roar'),260)}catch(e){console.error('cinema: no stinger',e)}
  setTimeout(()=>root.classList.remove('flash'),500);setTimeout(()=>{document.body.classList.remove('cin-slam');document.body.classList.remove('cin-fast')},3200)}
 function flyText(t,bossName){const lines=story&&story.titleIntro||[];let cap='';
  for(let i=0;i<CAPS.length;i++)if(t>=CAPS[i][0]&&t<CAPS[i][1]){cap=lines[i]||'';break}
  if(cap&&el.cap.textContent!==cap)el.cap.textContent=cap;root.classList.toggle('showCap',!!cap);
  if(bossName){if(el.name.textContent!==bossName){el.name.textContent=bossName;el.kick.textContent=''}root.classList.add('showName')}else root.classList.remove('showName')}
 // titleSpin asks what to show: the stage, the boss (or none) and where it is, and the crew (or none) with each hero's place; null = the resting title
 function flightPlan(dt){
  if(!fl||!fl.on)return null;
  const tt=document.querySelector('#title');if(!tt||tt.hidden){end(false);return null}
  if(!crewAsked){crewAsked=true;c.loadCrew(CREW).then(()=>{crewReady=true}).catch(e=>{console.error('cinema: the hero crew failed to load, the title flight is off',e);end(false)})}
  if(!ready||!crewReady)return null;
  fl.t+=dt;const t=fl.t;if(t>=FLIGHT){end(true);return null}
  let plan;
  if(t<B_VOID)plan={beat:'void',stage:'void',boss:null,u:t/B_VOID};
  else if(t<B_MONT){const i=Math.min(MONT.length-1,Math.floor((t-B_VOID)/MSEG)),u=(t-B_VOID-i*MSEG)/MSEG,id=MONT[i],def=bossDef(id),e=sstep(0,.55,u);
   plan={beat:'boss',seg:i,stage:id,boss:id,u,rise:REST*def.h/40-26*Math.pow(1-e,3),yaw:(u-.5)*.25,name:def.n.toUpperCase()}}
  else if(t<B_CREW){const u=(t-B_MONT)/(B_CREW-B_MONT);plan={beat:'crew',stage:'void',boss:null,u}}
  else{const u=(t-B_CREW)/(FLIGHT-B_CREW),def=bossDef('colossus'),e=sstep(.05,.8,u);plan={beat:'last',stage:'colossus',boss:'colossus',u,rise:REST*def.h/40-34*Math.pow(1-e,2),yaw:0,name:u>.35?'THE VOID COLOSSUS':''}}
  // the crew: each hero drops in on its own beat (staggered), faces the camera, then turns to face the Colossus
  if(plan.beat==='crew'||plan.beat==='last'){const tc=t-B_MONT;
   plan.crew=CREW.map((ch,k)=>{const d=clamp((tc-.15-k*.22)/.45),turn=plan.beat==='last'?sstep(.0,.25,plan.u):0;
    return {ch,x:CREW_X[k],y:6*(1-d)*(1-d),z:CREW_Z,yaw:-CREW_X[k]*.07*(1-turn)+Math.PI*turn,land:d}})}
  flyText(t,plan.name);return plan}
 // the camera for each beat
 function titleCamera(dt,plan){if(!plan)return false;const u=plan.u,e=sstep(0,1,u);
  if(plan.beat==='void'){P.set(0,15-10*e,30-12*e);L.set(0,2-1*e,-14)}
  else if(plan.beat==='boss'){const dir=plan.seg%2?-1:1,def=bossDef(plan.boss);P.set(dir*(-9+18*u),3.2+u*1.4,23-u*5);L.set(0,3+def.h*.17,-22)}
  else if(plan.beat==='crew'){P.set(Math.sin(u*1.2)*1.5,1.5+u*.9,13.5-u*3.5);L.set(0,1.7,CREW_Z)}
  else{const def=bossDef('colossus');P.set(2.5-2.5*e,1.6+.8*e,13-1*e);L.set(0,2.2+(def.h*.2)*e,-18)}   // low behind the crew, tilting up as the Colossus rises; the crew stays in the foot of the frame
  camera.position.copy(P);camera.lookAt(L);atm.update(null,dt,{swell:plan.beat==='boss'||plan.beat==='last'?.45:.2},plan.stage);return true}
 function replayIntro(){if(fl&&fl.on)return;crewAsked=crewReady=false;startFlight()}
 const api={event,scale,frame,flightPlan,titleCamera,state,skip,replayIntro,introDue,
  seek(t){if(fl&&fl.on)fl.t=t},get ready(){return ready},startIntro,endIntro,
  /* the resting title: slow orbit already in view.js; the rays on the void stage are off */
  titleAtmos(dt){atm.update(null,dt,state,'void')}};
 return api}
