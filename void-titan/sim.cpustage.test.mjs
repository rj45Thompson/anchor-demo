// cpu-super-moments (AAA audit aaa-cpu-super-moments, with cpu-specials-intro): the boss's intro and death belong to the player. A CPU
// ally starts no special, super or team surge while boss.state is 'intro' or 'dying', and still does once the boss can be fought.
import {ROSTER,newState,addHero,step,pickBoss,cpuInput} from './sim.js';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL cpustage:',m)}};
const DT=1/60,realRandom=Math.random,seeded=k=>{let s=k>>>0;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}};
const names=['Storm','Blade','Frost','Thorn'];
let intro=0,dying=0,fight=0,introT=0,dyingT=0;
for(const seed of [3,7,19])for(const bid of ['champion','knight','vharaxis']){
 seeded(seed*97+bid.length);const S=newState();const hs=names.map(n=>addHero(S,{ch:ROSTER.findIndex(r=>r.n===n),cpu:true}));pickBoss(S,bid);
 const full=()=>hs.forEach(h=>{h.hp=h.maxHp=99999;h.inv=999;h.mana=999;h.cd=[0,0,0]});
 const run=()=>{const before=hs.map(h=>h.cd.slice()),meter=S.meter||0,surge=S.surge||0;const I={};hs.forEach(h=>I[h.id]=cpuInput(S,h,DT));step(S,DT,I);S.fx.length=0;
  let n=0;hs.forEach((h,i)=>h.cd.forEach((c,s)=>{if(c>before[i][s]+.5)n++}));if((S.surge||0)>surge+1&&meter>0)n++;return n};
 // intro: the boss is still arriving, every ability is ready
 full();while(S.boss.state==='intro'&&introT<1e6){S.meter=100;S.fullT=9;intro+=run();introT+=DT}
 // fight: the same CPUs do use their abilities
 S.boss.hp=S.boss.max=1e9;for(let i=0;i<600;i++){if(i%120===0)full();fight+=run()}
 // death: everything ready again the moment the boss starts to fall
 Object.assign(S.boss,{state:'dying',st:0,hp:0});full();for(let i=0;i<600&&S.phase==='play';i++){S.meter=100;S.fullT=9;dying+=run();dyingT+=DT}
}
Math.random=realRandom;
ok(introT>2&&dyingT>2,'the intro and the death were both played (intro '+introT.toFixed(1)+' s, death '+dyingT.toFixed(1)+' s)');
ok(fight>20,'CPUs still use abilities while the boss can be fought (got '+fight+')');
ok(intro===0,'no CPU ability starts in the boss intro (got '+intro+')');
ok(dying===0,'no CPU ability starts while the boss is dying (got '+dying+')');
if(!fails)console.log('PASS cpustage: intro 0 over '+introT.toFixed(1)+' s, death 0 over '+dyingT.toFixed(1)+' s, fight '+fight);
