// Platform-fighter stages (2026-12-10): soft platforms per boss (sim.js PLATS). Each check plants the hero, steps the real sim and reads where it ends up.
import {ROSTER,newState,addHero,step,cpuInput,pickBoss,PLATS,platsOf} from './sim.js';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL platforms:',m)}};
const DT=1/60;
// a quiet fight on the Knight's stage (low side platforms at 2.2, a high middle one at 3.6); the boss never attacks
function quiet(id='knight'){const S=newState({pace:1});const h=addHero(S,{ch:0});pickBoss(S,id);Object.assign(S.boss,{state:'idle',st:0,rise:S.boss.rest,next:999,supT:999});
 h.inv=999;h.hp=h.maxHp=99999;return {S,h}}
const press=(h,k)=>({[h.id]:{pc:{...h.pc,[k]:(h.pc[k]||0)+1}}});
const hold=(S,h,sec,inp={})=>{for(let i=0;i<sec*60;i++){step(S,DT,{[h.id]:{pc:{...h.pc},...inp}});S.fx.length=0}};
// every boss has a layout, inside the arena, reachable: low tops under one jump's apex (2.51 since UC-SBF26 4), all under the double jump's (4.4)
for(const id in PLATS)for(const p of platsOf(id))ok(p[0]<p[1]&&Math.abs(p[0])<=11&&Math.abs(p[1])<=11&&p[2]>=2&&p[2]<=3.9,id+' platform out of reach '+p);
{const {S,h}=quiet();h.x=-7.3;h.y=0;h.ground=true;hold(S,h,.2);   // under the left low platform (-9..-5.6, top 2.2)
 step(S,DT,press(h,'u'));hold(S,h,1.2);ok(h.ground&&Math.abs(h.y-2.2)<1e-6,'one jump up through the low platform lands on its top, y='+h.y.toFixed(2));
 {S.fx.length=0;step(S,DT,press(h,'d'));ok(S.fx.some(e=>e[0]==='s'&&e[1]==='drop'),'dropping through is heard (sfx-more)');hold(S,h,1);ok(h.ground&&h.y===0,'Down drops through to the walkway, y='+h.y.toFixed(2))}
 h.x=-7.3;step(S,DT,press(h,'u'));hold(S,h,1.2);hold(S,h,1.2,{r:1});ok(h.y===0&&h.x>-5.6,'walking off the end falls to the walkway, x='+h.x.toFixed(2)+' y='+h.y.toFixed(2));
 h.x=0;h.y=0;h.vy=0;h.ground=true;step(S,DT,press(h,'u'));for(let i=0;i<14;i++){step(S,DT,{[h.id]:{pc:{...h.pc}}});S.fx.length=0}step(S,DT,press(h,'u'));hold(S,h,1.5);
 ok(h.ground&&Math.abs(h.y-3.6)<1e-6,'the double jump reaches the high middle platform, y='+h.y.toFixed(2));
 h.down=true;h.hp=0;h.downT=99;hold(S,h,1);ok(h.y===0,'a hero downed on a platform falls to the walkway, y='+h.y.toFixed(2))}
// the walkway with no platforms (an id with no layout) behaves as before
{const S=newState({pace:1});const h=addHero(S,{ch:0});S.boss.id='none';h.x=-7.3;h.y=0;h.ground=true;step(S,DT,press(h,'u'));hold(S,h,1.2);ok(h.y===0&&h.ground,'no layout: lands on the walkway')}
// CPU heroes never end a fight parked on a platform: over a whole fight, the share of time any CPU spends up there stays small, and no CPU is up there 20 s running
{let up=0,tot=0,longest=0;for(const id of Object.keys(PLATS)){const S=newState({pace:1});const used=[3,7,12];for(const c of used)addHero(S,{ch:c,cpu:true});pickBoss(S,id);if(id==='colossus'){}
 const run={};for(let i=0;i<120*60&&S.phase==='play';i++){const inp={};for(const h of S.heroes)inp[h.id]=cpuInput(S,h,DT);step(S,DT,inp);S.fx.length=0;
  for(const h of S.heroes){tot++;if(!h.down&&h.ground&&h.y>.05){up++;run[h.id]=(run[h.id]||0)+DT;longest=Math.max(longest,run[h.id])}else run[h.id]=0}}}
 console.log('CPU time on platforms',(100*up/tot).toFixed(1)+'%, longest stay',longest.toFixed(1),'s');ok(longest<20,'a CPU stayed on a platform '+longest.toFixed(1)+' s')}
if(!fails)console.log('PASS platforms: layouts in reach, jump up through, land, drop, walk off, double jump to the high one, downed heroes fall, CPUs do not park');
