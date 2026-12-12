// aaa-tutorial-first-fight (AAA audit): while S.lesson is set (a new player's MOVE and JUMP steps, learn.js) the boss starts no attack
// and a CPU ally starts no special, super or team surge; both come back when it is cleared.
import {ROSTER,newState,addHero,step,pickBoss,cpuInput} from './sim.js';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL lesson:',m)}};
const DT=1/60,realRandom=Math.random,seeded=k=>{let s=k>>>0;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}};
const names=['Storm','Blade','Thorn','Titan'],CALM=['intro','idle','stag','dying'];
let held={attacks:0,casts:0},free={attacks:0,casts:0};
for(const seed of [3,7,19])for(const bid of ['champion','knight','vharaxis']){
 seeded(seed*89+bid.length);const S=newState();const hs=names.map(n=>addHero(S,{ch:ROSTER.findIndex(r=>r.n===n),cpu:true}));pickBoss(S,bid);
 const full=()=>hs.forEach(h=>{h.hp=h.maxHp=99999;h.inv=999});
 const ready=()=>hs.forEach(h=>{h.mana=999;h.cd=[0,0,0]});   // once per phase; no Frost in the party, a freeze-locked boss could not attack either way
 const run=(secs,into)=>{for(let i=0;i<secs/DT;i++){if(i%120===0)full();const before=hs.map(h=>h.cd.slice()),was=S.boss.state,I={};hs.forEach(h=>I[h.id]=cpuInput(S,h,DT));step(S,DT,I);S.fx.length=0;
  if(!CALM.includes(S.boss.state)&&S.boss.state!==was)into.attacks++;hs.forEach((h,j)=>h.cd.forEach((c,s)=>{if(c>before[j][s]+.5)into.casts++}))}};
 S.lesson=true;while(S.boss.state==='intro')run(DT,held);S.boss.hp=S.boss.max=1e9;ready();S.meter=100;S.fullT=9;run(20,held);
 S.lesson=false;ready();run(20,free)
}
Math.random=realRandom;
ok(held.attacks===0,'no boss attack starts during the lesson (got '+held.attacks+')');
ok(held.casts===0,'no CPU ability starts during the lesson (got '+held.casts+')');
ok(free.attacks>9&&free.casts>9,'after the lesson the boss attacks and the CPUs use abilities (got '+free.attacks+' attacks, '+free.casts+' abilities)');
if(!fails)console.log('PASS lesson: held 0 attacks 0 abilities over 180 s, after '+free.attacks+' attacks and '+free.casts+' abilities over 180 s');
