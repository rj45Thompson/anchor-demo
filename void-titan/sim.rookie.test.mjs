// pt-first-boss-phone: nothing hurts while S.safe is set; with S.rookie (a player's first fight ever) an idle hero is still standing at 30 s against the first boss.
import {ROSTER,newState,addHero,step,pickBoss} from './sim.js';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL rookie:',m)}};
const DT=1/60,realRandom=Math.random,seeded=k=>{let s=k>>>0;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}};
function run(flags,secs){const low=[],down=[];
 for(let seed=1;seed<=12;seed++){seeded(seed*2654435761);const S=newState(),h=addHero(S,{ch:ROSTER.findIndex(r=>r.n==='Storm')});pickBoss(S,'champion');Object.assign(S,flags);
  while(S.boss.state==='intro'){step(S,DT,{});S.fx.length=0}
  let t=0,min=h.hp/h.maxHp;while(!h.down&&t<secs&&S.phase==='play'){step(S,DT,{});S.fx.length=0;t+=DT;min=Math.min(min,h.hp/h.maxHp)}
  low.push(min);down.push(h.down?t:Infinity)}
 return {low:Math.min(...low),fastest:Math.min(...down)}}
const safe=run({safe:true,rookie:true},60),first=run({rookie:true},30),plain=run({},60);
Math.random=realRandom;
ok(safe.low===1,'S.safe: health never drops in 60 s (lowest '+safe.low.toFixed(2)+')');
ok(first.fastest===Infinity,'S.rookie: every idle hero is standing at 30 s (one was down at '+first.fastest.toFixed(1)+')');
ok(plain.fastest<30,'without the flags the same seeds include a hero down inside 30 s (fastest '+plain.fastest.toFixed(1)+')');
if(!fails)console.log('PASS rookie: safe held full health 60 s, first fight idle heroes all standing at 30 s, plain fastest down '+plain.fastest.toFixed(1)+' s');
if(fails)process.exitCode=1;