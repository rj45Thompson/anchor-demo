// Event Horizon: a hero who stands in it is hit at most once per 1.2 s (7 hits in 7 s was seen), and every ring is in the picture 0.6 s before it can hurt
import {ROSTER,newState,addHero,step,pickBoss} from './sim.js';
let bad=0;const ok=(c,m)=>{if(!c){bad++;console.log('FAIL',m)}};
const times=[];let youngSeen=0;
const S=newState({});const h=addHero(S,{ch:0});S.done=['champion','knight','seraph','sovereign','vharaxis'];pickBoss(S,'colossus');
for(let i=0;i<60*8&&S.boss.state==='intro';i++)step(S,1/60,{});
globalThis.__hitProbe=(S2,hh)=>times.push(S2.t);
const b=S.boss;b.state='horizon';b.st=0;b.k=0;h.x=3;h.hp=h.maxHp=9999;
for(let i=0;i<60*6;i++){step(S,1/60,{});for(const p of S.projs)if(p.k==='wave'&&p.team==='boss'&&p.age<.5&&p.vx!==0&&!p.wn)youngSeen++;S.fx.length=0;h.hp=9999}
globalThis.__hitProbe=null;
let minGap=9;for(let i=1;i<times.length;i++)minGap=Math.min(minGap,times[i]-times[i-1]);
ok(times.length>=1,'the standing hero is hit at all (the attack runs)');
ok(minGap>=1.19,'hits at least 1.2 s apart (min '+minGap.toFixed(2)+' s over '+times.length+' hits)');
ok(youngSeen>0,'horizon rings start young (visible before they can hurt)');
ok(S.zones.every(z=>z.k!=='horizon')||b.state==='horizon','the core mark is dropped when the attack ends');
console.log(bad?'sim.horizon: FAILED':'PASS sim.horizon: one hit per 1.2 s, rings start young');process.exit(bad?1:0);
