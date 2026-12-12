// What the view does with sound that is not an sfx 'event' (h-sound): the music bed, the jump / land efforts and the pad rumble, driven from each frame's state.
// view.js calls frame(S, myIds) every frame and event(ev) for every fx event; it is all view-only (the sim and the room server never see it).
import {STAGES} from './music.js';
import {heart,lowHpLevel} from './heartbeat.js';

// the music's intensity by boss phase; the last phase (3) is full. An intro is a quiet bed, a dying boss fades the bed out.
const BY_PHASE=[0,.35,.65,1];
export function intensityFor(b){return b.state==='intro'?.12:BY_PHASE[Math.min(3,Math.max(1,b.phase||1))]}

export function createSoundtrack({sfx,music,rumble,VOICE,ROSTER,voiceKey,BANK,pausedEl=()=>false,beat=heart,turned=()=>!!globalThis.matchMedia?.('(orientation:portrait) and (pointer:coarse)').matches}){
 const prev={},warned={};let lastJump=-1e9;
 const voice=(h,kind)=>{const v=VOICE[ROSTER[h.ch].n],key=v&&voiceKey(v.g,kind);if(key&&BANK[key])sfx.play(key,{rate:v.p})};
 // which hero each pad drives: main.js sends every pad to hero 0 when one player is local, pad i to local hero i when two are
 const padsOf=(id,myIds)=>myIds.length>1?[myIds.indexOf(id)]:myIds[0]===id?[0,1]:[];
 function frame(S,myIds){
  const b=S.b,now=performance.now();
  if(music.held){/* the sound test is playing a bed: leave it alone */}
  else if(S.ph==='play'&&b&&b.state!=='dying'&&b.id){
   if(!STAGES[b.id]){if(!warned[b.id]){warned[b.id]=1;console.error('music: no stage for boss '+b.id)}}
   else{const I=pausedEl()?.04:intensityFor(b);if(music.active&&music.stage===b.id)music.setIntensity(I);else music.start(b.id,I)}}
  else if(music.active)music.stop(b&&b.state==='dying'?2.5:1.2);
  // low-hp-heartbeat: only in a fight you can see and act in; the bed drops a little under it
  const low=S.ph==='play'&&!(b&&b.state==='dying')&&!pausedEl()&&!turned()?lowHpLevel(S,myIds):0;beat.frame(low);music.under(low>0?.55:1);
  if(S.ph!=='play'){for(const id in prev)delete prev[id];return}
  const seen={};
  for(const h of S.h){seen[h.id]=1;const p=prev[h.id];
   if(p&&p.ch===h.ch&&!h.down){
    // voice-jump: a second jump counts too; a landing only after a real fall (0.55 s in the air), so walking off a step is quiet
    if(h.jumps>p.jumps&&now-lastJump>350&&Math.random()<.75){lastJump=now;voice(h,'jump')}
    if(!p.ground&&h.ground&&now-p.air>550)voice(h,'land');
    // rumble: your own hero lost health -> a pulse, harder the more of the bar it was
    if(h.hp<p.hp-.5){const lost=(p.hp-h.hp)/Math.max(1,h.maxHp||100);for(const i of padsOf(h.id,myIds))rumble.play(i,Math.min(.12,.07+lost*.5),'hurt')}}
   prev[h.id]={ch:h.ch,jumps:h.jumps||0,ground:h.ground,hp:h.hp,air:h.ground?now:(p&&!p.ground?p.air:now)}}
  for(const id in prev)if(!seen[id])delete prev[id]}
 // the sim's fx 'k' event: [amount, hold]. A hold of 0.06 s or more is a heavy impact (the same threshold cinema.js holds the view for)
 function event(ev){if(ev[0]==='k'&&ev[2]>=.06)rumble.all(ev[2],'impact')}
 return {frame,event}}
