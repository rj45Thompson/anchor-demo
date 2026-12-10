// Final Boss Hunter - the camera director and the intros (UC-SBF14, UC-SBF15 step 4, UC-SBF16 step 1).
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
import {BOSSES,bossDef,REST} from './sim.js';
import {sfx} from './sfx.js';

const SEEN_BOSS='sbf-intro-seen',SEEN_TITLE='sbf-title-seen';
const SEG=2.6,FLIGHT=SEG*6,SLAM=1.2;     // the title flight: 2.6 s per stage, six stages, then the logo (about 17 s in all, under the 20 s limit)
const CAP_AT=.9,CAP_LEN=2.0,CARD_AT=.95,CARD_LEN=3.2;  // a boss intro: the name card, then each of three lines about 2 s
// the card waits for the projector disc (projector.js) to finish its 1.0 s descent through the top of the frame, and leaves before it rises at 3.3 s
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const store=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){console.error('cinema: could not use localStorage',e)}};

export function createCinema(c){
 const {camera,CAM,reduce,coarse,headW,atm,loadBoss}=c;
 const P=new THREE.Vector3(),L=new THREE.Vector3(),P0=new THREE.Vector3(),L0=new THREE.Vector3(),T=new THREE.Vector3(),Q=new THREE.Vector3(),W=new THREE.Vector3();
 let clock=0,punch=0,push=null,minor=null,lastS=null,ts=1,wasIntro=false,swell=0,story=null,baseZoom=1;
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
  intro={id,t:0,lines:sb?sb.intro:[],canSkip:seen.includes(id),skipped:false,title:sb?sb.title:''};
  if(!seen.includes(id)){seen.push(id);store(SEEN_BOSS,seen.join(','))}
  el.kick.textContent=intro.title;el.name.textContent=(def.mega?'MEGA BOSS · ':'')+def.n.toUpperCase();el.hint.textContent=intro.canSkip?'TAP OR PRESS ANY KEY TO SKIP':'';
  root.classList.add('cinOn')}
 function endIntro(){intro=null;root.classList.remove('cinOn','showName','showCap');el.hint.textContent=''}
 function tickIntro(dt){if(!intro)return;intro.t+=dt;const t=intro.t,n=intro.lines.length;
  root.classList.toggle('showName',t>=CARD_AT&&t<CARD_LEN);
  const i=Math.floor((t-CAP_AT)/CAP_LEN),inCap=t>=CAP_AT&&i<n;
  if(inCap){const line=intro.lines[i];if(el.cap.textContent!==line)el.cap.textContent=line;const u=(t-CAP_AT)-i*CAP_LEN;root.classList.toggle('showCap',u<CAP_LEN-.25)}else root.classList.remove('showCap');
  if(t>CAP_AT+n*CAP_LEN)endIntro()}
 function skip(){
  if(intro&&intro.canSkip){intro.skipped=true;endIntro()}
  if(fl&&fl.on&&fl.t<FLIGHT){fl.t=FLIGHT}}
 addEventListener('keydown',skip);addEventListener('pointerdown',skip);

 /* ---------------- events from the fight ---------------- */
 function event(ev){atm.event(ev);const k=ev[0],a=ev[1];
  if(k==='ab'&&ev[2]===2)push={id:a,t:0};
  else if(k==='w'&&/^phase|BROKEN|STAGGER|SHATTER/i.test(a+' '+(ev[2]||''))&&lastS&&lastS.ph==='play'&&lastS.b.state!=='intro'&&!intro&&!(push&&push.t<.6)&&!minor)minor={t:0};
  else if(k==='k'&&a>=.7)punch=Math.min(1.3,punch+a*.6*(reduce?.5:1));
  else if(k==='f')punch=Math.min(1.3,punch+.4*(reduce?.5:1))}

 /* ---------------- slow motion: the view's own clock ---------------- */
 function scale(S,dt){const b=S&&S.b;let want=1;if(!reduce&&b&&S.ph==='play'&&b.state==='dying'&&b.st<3.4)want=.3;ts+=(want-ts)*Math.min(1,dt*(want<ts?10:3));return dt*ts}

 /* ---------------- the heroes never leave the frame ---------------- */
 const pts=[];
 function inFrame(S,head){camera.position.copy(P);camera.lookAt(L);camera.updateMatrixWorld(true);
  for(const p of pts){W.copy(p).project(camera);if(Math.abs(W.x)>.93||W.y<-.94||W.y>.94||W.z>1)return false}
  if(head){W.copy(head).project(camera);if(Math.abs(W.x)>1.04||W.y>1.04)return false}return true}
 function frame(S,dt,rdt,o){
  lastS=S;clock+=rdt;const b=S.b,mx=o.mx;
  // the plain fight camera (what view.js always did)
  P0.set(mx,CAM.y,CAM.z);L0.set(mx*.6,CAM.ly,CAM.lz);
  // boss intro: starts when the sim's intro state starts (local or online), follows its timer
  const isIntro=S.ph==='play'&&b.state==='intro';if(isIntro&&!wasIntro){if(intro)endIntro();startIntro(b.id)}if(!isIntro&&wasIntro&&intro&&intro.t<1)endIntro();wasIntro=isIntro;
  tickIntro(rdt);
  const introT=intro?intro.t:0;swell=intro?clamp(sstep(0,1.2,introT)*(1-sstep(3.2,6.8,introT))):swell*Math.pow(.2,rdt);
  const head=headW();const hv=W.copy(head).project(camera);const headSeen=Math.abs(hv.x)<1&&hv.y<1&&hv.y>-1;const headP=headSeen?head.clone():null;
  pts.length=0;for(const h of S.h)if(!h.down)pts.push(new THREE.Vector3(h.x,h.y+1.7,0),new THREE.Vector3(h.x,0,0));
  P.copy(P0);L.copy(L0);
  // 1 the boss-intro dolly: from low and far, looking up at the rising boss, to the fight camera
  if(isIntro&&!(intro&&intro.skipped)){const e=sstep(0,1,b.st/3.2),e2=e*e*(3-2*e);Q.set(mx,2.0,31);T.set(0,Math.max(9,head.y*.55),-22);P.lerpVectors(Q,P,e2);L.lerpVectors(T,L,e2)}
  // 2 a super: push in on the hero who cast it (the other heroes keep the frame honest, see the loop below)
  let kPush=0;
  if(push){push.t+=rdt;const t=push.t;kPush=(sstep(0,.25,t)*(1-sstep(.8,1.7,t)));const h=S.h.find(x=>x.id===push.id);
   if(!h||t>1.7)push=null;else{const hx=h.x;Q.set(hx*.78+mx*.2,4.1,9.2);T.set(hx*.5,3.6,-7);P.lerp(Q,.6*kPush);L.lerp(T,.6*kPush)}}
  else if(minor){minor.t+=rdt;const t=minor.t,km=sstep(0,.2,t)*(1-sstep(.5,1.2,t));if(t>1.2)minor=null;else{Q.set(mx*.7,5.0,12.4);P.lerp(Q,.4*km);L.y+=.3*km}}
  // 3 the kill cam: while the boss dies, a slow orbit round the middle of the fight
  if(S.ph==='play'&&b.state==='dying'&&!reduce){const u=clamp(b.st/4.2),w=sstep(0,.5,b.st)*(1-sstep(3.7,4.2,b.st));const ang=(b.id.length%2?-1:1)*(.15+.8*u*u*(3-2*u)*.9);
   T.set(0,6+Math.max(0,head.y-6)*.35,-11);Q.set(T.x+Math.sin(ang)*25,3.2+u*3.6,T.z+Math.cos(ang)*26);P.lerp(Q,.85*w);L.lerp(T,w)}
  // 4 a punch toward a big impact
  punch*=Math.pow(.03,rdt);if(punch<.003)punch=0;P.z-=punch*1.1;P.y-=punch*.12;
  // 5 the handheld drift (not with reduced motion)
  if(!reduce){const a=.06;P.x+=(Math.sin(clock*.71)+Math.sin(clock*1.9)*.4)*a;P.y+=(Math.sin(clock*.93+1)+Math.sin(clock*2.3)*.3)*a*.7;L.x+=Math.sin(clock*.53+2)*.05;L.y+=Math.sin(clock*.67)*.04}
  // the heroes never leave the frame: ease the whole pose back toward the plain camera until they are all in (and the boss's head, if the plain camera shows it)
  const Pt=P.clone(),Lt=L.clone();let s=1;
  for(const k of [1,.75,.5,.3,.15,0]){s=k;P.lerpVectors(P0,Pt,k);L.lerpVectors(L0,Lt,k);if(inFrame(S,headP))break}
  camera.position.set(P.x+o.sx,P.y+o.sy,P.z);camera.lookAt(L);
  const z=1+punch*.035;if(Math.abs(z-camera.zoom)>.0005){camera.zoom=z;camera.updateProjectionMatrix()}
  state.fit=s}
 const state={fit:1,get intro(){return intro},get swell(){return swell},get punch(){return punch},get slow(){return ts},get push(){return push},get flight(){return fl}};

 /* ---------------- title intro (UC-SBF16 step 1) ---------------- */
 const ids=BOSSES.map(d=>d.id);
 let fl=null,ready=false;
 if(!store(SEEN_TITLE)&&!reduce&&!new URLSearchParams(location.search).get('room')){
  fl={on:true,t:0,slammed:false};document.body.classList.add('cin-fly');
  Promise.all(ids.map(id=>loadBoss(id))).then(()=>{ready=true}).catch(e=>{console.error('cinema: a boss model failed to load, the title flight is off',e);end(false)})}
 else if(!store(SEEN_TITLE))store(SEEN_TITLE,'1');
 function end(slam){if(!fl||!fl.on)return;fl.on=false;document.body.classList.remove('cin-fly');store(SEEN_TITLE,'1');if(slam)doSlam()}
 function doSlam(){fl.slammed=true;document.body.classList.add('cin-slam');root.classList.add('flash');
  try{sfx.play('slam');setTimeout(()=>sfx.play('roar'),260)}catch(e){console.error('cinema: no stinger',e)}
  setTimeout(()=>root.classList.remove('flash'),500);setTimeout(()=>document.body.classList.remove('cin-slam'),3200)}
 // titleSpin asks for the stage and boss to show and where the boss is; null = the resting title
 function flightPlan(dt){
  if(!fl||!fl.on||!ready)return null;
  const tt=document.querySelector('#title');if(!tt||tt.hidden){end(false);return null}
  fl.t+=dt;if(fl.t>=FLIGHT){end(true);return null}
  const seg=Math.min(5,Math.floor(fl.t/SEG)),u=(fl.t-seg*SEG)/SEG,id=ids[seg],def=bossDef(id),rest=REST*def.h/40,e=sstep(0,.62,u);
  return {stage:id,boss:id,rise:rest-30*Math.pow(1-e,3),yaw:(u-.5)*.3,sil:.035,seg,u}}
 // the camera for a flight frame: a slow truck past the boss, alternating sides, a little higher each stage
 function titleCamera(dt,plan){if(!plan)return false;const dir=plan.seg%2?-1:1,u=plan.u,def=bossDef(plan.boss);
  P.set(dir*(-11+22*u),3.4+plan.seg*.5+u*1.2,24-u*5);L.set(0,3+def.h*.16,-22);camera.position.copy(P);camera.lookAt(L);
  atm.update(null,dt,{swell:.35},plan.stage);return true}
 const api={event,scale,frame,flightPlan,titleCamera,state,skip,
  seek(t){if(fl&&fl.on)fl.t=t},get ready(){return ready},startIntro,endIntro,
  /* the resting title: slow orbit already in view.js; the rays on the void stage are off */
  titleAtmos(dt){atm.update(null,dt,state,'void')}};
 return api}
