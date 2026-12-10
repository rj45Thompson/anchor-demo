// colossus-sig-rate (2026-12-10): in boss phases 1-2 the random attack pick never follows a signature attack with another signature;
// phase 3 still may (and the deliberate chain of stars 4-5 is untouched). Each trial plants the boss idle right after a signature attack
// and steps the real sim once to see what it picks.
import {newState,addHero,step,pickBoss,BOSSES,BOSS_ATTACKS} from './sim.js';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL sig-rate:',m)}};
const realRandom=Math.random;let s=12345;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296};
const isSig=k=>!!(BOSS_ATTACKS[k]&&BOSS_ATTACKS[k].sig);
function picks(bid,phase,n=200){let sig=0;const D=BOSSES.find(b=>b.id===bid);const sigs=D.atk.filter(isSig);
 for(let i=0;i<n;i++){const S=newState({pace:1});addHero(S,{ch:0});if(D.mega)S.done=BOSSES.filter(b=>!b.mega).map(b=>b.id);ok(pickBoss(S,bid),'pick '+bid);
  const b=S.boss;Object.assign(b,{state:'idle',st:0,next:0,supT:999,chain:null,phase,last:sigs[i%sigs.length]});
  step(S,1/60,{});ok(b.state!=='idle','the boss picked nothing');if(isSig(b.state))sig++}
 return sig}
for(const bid of ['colossus','vharaxis','champion']){
 const p1=picks(bid,1),p2=picks(bid,2),p3=picks(bid,3);
 ok(p1===0,bid+' phase 1 followed a signature with a signature '+p1+'/200');
 ok(p2===0,bid+' phase 2 followed a signature with a signature '+p2+'/200');
 ok(p3>0,bid+' phase 3 never follows a signature with a signature (it still may) 0/200');
 console.log('  '+bid+': signature after signature, random pick: phase 1 '+p1+', phase 2 '+p2+', phase 3 '+p3+' of 200')}
Math.random=realRandom;
if(!fails)console.log('PASS sig-rate: phases 1-2 never pick a signature right after one; phase 3 still can');
