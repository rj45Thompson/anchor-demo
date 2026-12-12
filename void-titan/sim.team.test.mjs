// team-roles (RJ 12-10 "focus on team work"): DUO STRIKE (two heroes' heavies within 0.8 s), JUGGLE (a teammate's hit on a launched minion
// pays double), TEAM REVIVE (two helpers revive twice as fast). Each check drives the real sim with two heroes.
import {ROSTER,newState,addHero,step,pickBoss,MOB,snapshot,TEAM_FULL,TEAM_SURGE_S,manaCost,cpuInput} from './sim.js';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL team:',m)}};
const DT=1/60,ID=n=>ROSTER.findIndex(r=>r.n===n);
function two(){const S=newState();const a=addHero(S,{ch:ID('Storm')}),b=addHero(S,{ch:ID('Blade')});pickBoss(S,'champion');
 Object.assign(S.boss,{state:'idle',st:0,rise:S.boss.rest,next:999,supT:999});for(const h of [a,b]){h.inv=999;h.hp=h.maxHp=99999;h.face=1}a.x=-1;b.x=1;b.face=-1;
 for(let i=0;i<10;i++)step(S,DT,{});S.fx.length=0;return {S,a,b}}
const press=(h,k)=>({[h.id]:{pc:{...h.pc,[k]:(h.pc[k]||0)+1}}});
const run=(S,n,inp={})=>{for(let i=0;i<n;i++)step(S,DT,inp)};
// DUO STRIKE: heavies from two heroes landing within 0.8 s
{const {S,a,b}=two();step(S,DT,{...press(a,'hv'),...press(b,'hv')});const hp=S.boss.hp;let duo=false;for(let i=0;i<60;i++){step(S,DT,{});if(S.fx.some(e=>e[0]==='w'&&e[1]==='DUO STRIKE!'))duo=true;S.fx.length=0}
 ok(duo,'two heavies together make a DUO STRIKE');ok(S.team>=1&&snapshot(S).tm===S.team,'a DUO STRIKE is counted as a team move and sent in the snapshot (player-levels)')}
{const {S,a,b}=two();step(S,DT,press(a,'hv'));run(S,90);S.fx.length=0;step(S,DT,press(b,'hv'));let duo=false;for(let i=0;i<60;i++){step(S,DT,{});if(S.fx.some(e=>e[0]==='w'&&e[1]==='DUO STRIKE!'))duo=true;S.fx.length=0}
 ok(!duo,'heavies 1.5 s apart are no DUO STRIKE')}
{const {S,a}=two();step(S,DT,press(a,'hv'));run(S,35);S.fx.length=0;step(S,DT,press(a,'hv'));let duo=false;for(let i=0;i<60;i++){step(S,DT,{});if(S.fx.some(e=>e[0]==='w'&&e[1]==='DUO STRIKE!'))duo=true;S.fx.length=0}
 ok(!duo,'one hero alone cannot DUO STRIKE')}
// JUGGLE: a's heavy launches a grunt; b's hit while it is up pays double; a's own follow-up does not
{const {S,a,b}=two();const g={id:1,k:'grunt',x:0,y:0,vy:0,vx:0,face:-1,hp:999,max:999,cd:99,wind:0,hurt:0,stun:0,guard:0};S.mobs.push(g);a.x=-.8;b.x=.9;b.face=-1;
 step(S,DT,press(a,'hv'));let i=0;while(!(g.y>0)&&i++<60)step(S,DT,{});ok(g.y>0&&g.launcher===a.id,'a heavy launches the minion');
 S.fx.length=0;const hp=g.hp;b.x=g.x+.9;b.face=-1;step(S,DT,press(b,'a'));let j=0,seen=false;while(g.hp===hp&&j++<30){if(S.fx.some(e=>e[0]==='tx'&&e[1]==='JUGGLE x2'))seen=true;step(S,DT,{})}if(S.fx.some(e=>e[0]==='tx'&&e[1]==='JUGGLE x2'))seen=true;
 ok(seen,'a teammate hit on it in the air is a JUGGLE x2 (damage '+(hp-g.hp)+')')}

// TEAM REVIVE: one helper takes 1.5 s, two helpers half that
{const {S,a,b}=two();const c=addHero(S,{ch:ID('Frost')});c.inv=999;c.down=true;c.hp=0;c.downT=99;c.x=0;a.x=.5;b.x=-.5;
 let n=0;while(c.down&&n<300){step(S,DT,{});n++}ok(!c.down&&n*DT<1,'two helpers revive in under 1 s ('+(n*DT).toFixed(2)+' s)')}
{const {S,a,b}=two();const c=addHero(S,{ch:ID('Frost')});c.inv=999;c.down=true;c.hp=0;c.downT=99;c.x=0;a.x=.5;b.x=-6;
 let n=0;while(c.down&&n<300){step(S,DT,{});n++}ok(!c.down&&n*DT>=1.4,'one helper takes the full 1.5 s ('+(n*DT).toFixed(2)+' s)')}
// a hero who drops in mid-fight can act at once (12-10: addHero gave held:{}, which reads as "in the boss's hand", so a mid-fight joiner was frozen
// until the next boss - every online drop-in)
{const {S}=two();const c=addHero(S,{ch:ID('Frost')});c.inv=999;const x0=c.x;for(let i=0;i<30;i++)step(S,DT,{[c.id]:{r:1,pc:{...c.pc}}});ok(c.x>x0+1,'a mid-fight joiner can move (moved '+(c.x-x0).toFixed(2)+')')}
// TEAM METER (h-combat 12-10): team moves fill a shared meter; full, anyone's 'ts' press starts a TEAM SURGE (all supers free for 5 s)
{const {S,a,b}=two();const tsP=h=>({[h.id]:{pc:{...h.pc,ts:(h.pc.ts||0)+1}}});
 ok(S.meter===0&&snapshot(S).mt===0,'the meter starts empty and is in the snapshot');
 step(S,DT,{...press(a,'hv'),...press(b,'hv')});run(S,40);ok(S.meter===1&&snapshot(S).mt===1,'a DUO STRIKE fills the meter by one ('+S.meter+')');
 step(S,DT,tsP(a));ok(!(S.surge>0)&&S.meter===1,'a press while the meter is not full does nothing');
 S.meter=TEAM_FULL;a.cd=[5,5,5];b.cd=[5,5,5];a.mana=b.mana=0;S.fx.length=0;step(S,DT,tsP(b));
 ok(S.surge>TEAM_SURGE_S-.1&&S.meter===0&&snapshot(S).sg>0,'a full meter + a press by ANY hero starts the surge and empties the meter');
 ok(S.fx.some(e=>e[0]==='w'&&e[1]==='TEAM SURGE!'),'the surge is named');
 step(S,DT,{});ok(a.cd[2]===0&&b.cd[2]===0&&a.mana>=manaCost(a,2)&&b.mana>=manaCost(b,2),'during the surge every hero super is off cooldown and paid for');
 ok(a.cd[0]>0,'only the supers are free, not the basic specials');
 S.fx.length=0;
 run(S,60*TEAM_SURGE_S);ok(!(S.surge>0),'the surge ends after '+TEAM_SURGE_S+' s');
 a.cd[2]=9;run(S,2);ok(a.cd[2]>0,'after the surge supers cool down again')}
{const {S,a,b}=two();S.surge=3;step(S,DT,{...press(a,'hv'),...press(b,'hv')});run(S,40);ok(S.meter===0&&S.team>=1,'the meter does not fill during a surge (team moves still counted)')}
{const R=Math.random;let q=7;Math.random=()=>(q=(q*1664525+1013904223)>>>0)/4294967296;try{const {S,a,b}=two();S.meter=TEAM_FULL;S.fullT=0;a.cpu=b.cpu=true;let n=0;while(!(S.surge>0)&&n<60*6){const inp={};for(const h of S.heroes)inp[h.id]=cpuInput(S,h,DT);step(S,DT,inp);n++}
 ok(S.surge>0&&n/60>3,'CPU allies spend a full meter only after it stood full 3 s ('+(n/60).toFixed(1)+' s)')}finally{Math.random=R}}   // seeded: the CPU's random draws made this flaky (backlog team-test-flake)
if(!fails)console.log('PASS team: DUO STRIKE (two heroes, 0.8 s), JUGGLE x2 for a teammate, TEAM REVIVE twice as fast, TEAM METER + SURGE');
