// aaa-banner-lanes (2026-12-11): every boss TELL banner (an attack starting, a grab, a phase change) carries the 'tell' tag so the
// view gives it the main lane; no team callout or hero special carries it. Each boss is forced through every attack it has, with
// two CPU heroes fighting, and the banners it raises are read off the event stream.
import {newState,addHero,step,pickBoss,forceAttack,cpuInput,BOSSES,ROSTER} from './sim.js';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL tells:',m)}};
const realRandom=Math.random;let s=777;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296};
const WAKE={champion:'THE CHAMPION AWAKENS',knight:'THE KNIGHT AWAKENS',seraph:'THE SERAPH AWAKENS',sovereign:'THE SOVEREIGN AWAKENS',vharaxis:'VHARAXIS AWAKENS',colossus:'THE COLOSSUS AWAKENS'};
// READ from sim.js's boss attack functions: the banners that say how to survive an attack
const TELLS=new Set(['BROOD','⚠ NOVA CANNON','⚠ BLACK HOLE','MACE SLAM',"CHAMPION'S RALLY",'LANCE CHARGE','SHIELD WALL','HALO RINGS',
 'JUDGEMENT FEATHERS','GRAVITY WELL','VOID CLONES','DEVOUR','METEOR SWARM','COLLAPSE','EVENT HORIZON','GRAB','IT IS ENRAGED',
 // phase-line-names-colossus: the phase 2 banner of each boss names that boss
 ...Object.values(WAKE)]);
const isTell=big=>TELLS.has(big)||big.startsWith('CAUGHT: ');
const ID=n=>ROSTER.findIndex(r=>r.n===n),DT=1/30;
const seen=new Set();let callouts=0;
for(const D of BOSSES){
 for(const k of D.atk){
  const S=newState();for(const n of ['Storm','Aegis'])addHero(S,{ch:ID(n),cpu:true});if(D.mega)S.done=BOSSES.filter(b=>!b.mega).map(b=>b.id);
  if(!pickBoss(S,D.id)){ok(false,'pick '+D.id);continue}
  S.boss.state='idle';ok(forceAttack(S,k),'force '+D.id+' '+k);
  for(let i=0;i<150&&S.phase==='play';i++){const I={};for(const h of S.heroes)I[h.id]=cpuInput(S,h,DT);step(S,DT,I);
   if(i===60&&S.boss.phase<2){S.boss.hp=S.boss.max*.4}   // walk the boss into its next phase so the phase banner is read too
   for(const e of S.fx)if(e[0]==='w'){const tagged=e[3]==='tell';
    if(isTell(e[1])){seen.add(e[1].startsWith('CAUGHT: ')?'CAUGHT':e[1]);ok(tagged,D.id+' '+k+': the tell "'+e[1]+'" is not tagged')}
    else{callouts++;ok(!tagged,D.id+' '+k+': "'+e[1]+'" is tagged as a tell but is not one')}}
   S.fx.length=0}}}
// phase-line-names-colossus: walk every boss into phase 2 and read the line it is announced with
for(const D of BOSSES){const S=newState();addHero(S,{ch:ID('Storm'),cpu:true});if(D.mega)S.done=BOSSES.filter(b=>!b.mega).map(b=>b.id);
 ok(pickBoss(S,D.id),'pick '+D.id);S.boss.state='idle';S.boss.hp=S.boss.max*.4;const said=[];
 for(let i=0;i<300&&S.phase==='play'&&S.boss.phase<2;i++){S.fx.length=0;const I={};for(const h of S.heroes)I[h.id]=cpuInput(S,h,DT);step(S,DT,I);
  for(const e of S.fx)if(e[0]==='w'&&e[2]==='phase 2')said.push(e[1])}
 ok(said.length===1&&said[0]===WAKE[D.id],D.id+': phase 2 announced as '+JSON.stringify(said)+', expected '+WAKE[D.id])}
Math.random=realRandom;
ok(seen.size>=12,'only '+seen.size+' different tells were raised ('+[...seen].join(', ')+')');
ok(callouts>0,'no other banner was raised, so the untagged half was never checked');
if(!fails)console.log('PASS tells: '+seen.size+' different boss tells all tagged, '+callouts+' other banners untagged');
