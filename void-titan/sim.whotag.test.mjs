// clear-view (RJ 12-13): 'tx' and 'w' events end with the acting hero, so each screen can show its player's numbers and callouts and drop the party's.
// The boss's own doing has no hero (null), and a boss tell stays tagged 'tell'.
import {ROSTER,newState,addHero,step,pickBoss,forceAttack} from './sim.js';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL whotag:',m)}};
const DT=1/60,ID=n=>ROSTER.findIndex(r=>r.n===n);
const press=(h,k)=>({[h.id]:{pc:{...h.pc,[k]:(h.pc[k]||0)+1}}});
const S=newState(),a=addHero(S,{ch:ID('Blade')}),b=addHero(S,{ch:ID('Storm')});pickBoss(S,'champion');
Object.assign(S.boss,{state:'idle',st:0,rise:S.boss.rest,next:999,supT:999});for(const h of [a,b]){h.inv=999;h.hp=h.maxHp=99999}
for(let i=0;i<10;i++)step(S,DT,{});S.fx.length=0;
const seen=[];const run=(n,I)=>{for(let i=0;i<n;i++){step(S,DT,i?{}:I||{});seen.push(...S.fx);S.fx.length=0}};
a.face=1;a.x=-1;b.x=4;run(90,press(a,'a'));
const nums=seen.filter(e=>e[0]==='tx'&&/^(CRIT )?\d+$/.test(e[1]));
ok(nums.length>0&&nums.every(e=>e.length===8&&e[7]===a.id),'a damage number ends with the hero who hit ('+JSON.stringify(nums.slice(0,2))+')');
seen.length=0;S.fx.length=0;forceAttack(S,'maceslam');seen.push(...S.fx);run(90);   // the sweep raises no banner; the mace slam does
const tell=seen.find(e=>e[0]==='w'&&e[1]==='STAR SLAM');
ok(tell&&tell.length===5&&tell[3]==='tell'&&tell[4]===null,'a boss tell is tagged tell and belongs to no hero ('+JSON.stringify(tell)+')');
if(!fails)console.log('PASS whotag: numbers and banners say which hero caused them');
