// too-far-cpu-only (AAA backlog, 2026-12-12): the grey "too far" hint after a swing that cannot reach the boss is for a player. A CPU ally
// whiffing prints nothing, so three CPUs do not fill the floor with stacked hints. Both heroes stand out of reach and swing once.
import {ROSTER,newState,addHero,step,pickBoss} from './sim.js';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL toofar:',m)}};
const DT=1/60;
function whiffs(cpu){const S=newState();const h=addHero(S,{ch:ROSTER.findIndex(r=>r.n==='Storm'),cpu});pickBoss(S,'champion');
 Object.assign(S.boss,{state:'idle',st:0,rise:S.boss.rest,next:999,supT:999});h.inv=999;h.hp=h.maxHp=99999;h.x=10;
 const tags=[];const go=pc=>{step(S,DT,{[h.id]:{pc}});for(const e of S.fx)if(e[0]==='tx'&&e[1]==='too far')tags.push(e);S.fx.length=0};
 for(let i=0;i<10;i++)go({...h.pc});go({...h.pc,a:(h.pc.a||0)+1});for(let i=0;i<60;i++)go({...h.pc});
 return tags.length}
const human=whiffs(false),cpu=whiffs(true);
ok(human>=1,'a human whiff prints "too far" (got '+human+')');
ok(cpu===0,'a CPU ally whiff prints nothing (got '+cpu+')');
if(!fails)console.log('PASS toofar: human whiff printed '+human+', CPU whiff printed '+cpu);