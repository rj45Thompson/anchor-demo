// pacing (RJ 12-10: "slow it down quite considerably, but make the punches fast"): the world runs at WORLD_SPEED of real time, the hero's own swing does not.
import {ROSTER,BOSSES,newState,addHero,step,pickBoss,forceAttack,attackData,WORLD_SPEED,ACTION_SPEED} from './sim.js';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL pace:',m)}};
const DT=1/60;
ok(WORLD_SPEED>=.4&&WORLD_SPEED<=.8,'the world speed is well below 1 but still playable: '+WORLD_SPEED);
function arena(pace){const S=newState(pace==null?{}:{pace});const h=addHero(S,{ch:0});pickBoss(S,'champion');Object.assign(S.boss,{state:'idle',st:0,rise:S.boss.rest,next:99,supT:99});h.x=-9;h.inv=0;return {S,h}}
// the boss's Sweep: real seconds from the first frame of the attack to its first telegraph ending (b.st reaching the wind-up length)
function windup(pace){const {S}=arena(pace);forceAttack(S,'sweep');let n=0;while(n<1200&&S.boss.state==='sweep'&&S.boss.st<1.0/S.boss.spd-1e-6){S.boss.next=99;step(S,DT,{});n++}return n*DT}
const tele=()=>{const {S}=arena(1);forceAttack(S,'sweep');S.boss.next=99;step(S,DT,{});return 1.0/S.boss.spd};
const w1=windup(1),wd=windup();
ok(Math.abs(w1-tele())<.05,'at pace 1 the wind-up is its authored length: '+w1.toFixed(2));
ok(Math.abs(wd/w1-1/WORLD_SPEED)<.06,'the boss wind-up takes 1/speed longer: '+w1.toFixed(2)+' s -> '+wd.toFixed(2)+' s');
// the hero's light attack: real seconds from the press to the swing becoming active are the authored startup, at any pace
function startup(pace){const {S,h}=arena(pace);h.x=0;step(S,DT,{[h.id]:{pc:{a:0},a:1}});let n=0;h.act=null;step(S,DT,{[h.id]:{a:1,pc:{}}});while(n<200&&!(h.act&&h.act.t>=h.act.d.a0)){step(S,DT,{[h.id]:{a:1,pc:{}}});n++}return h.act?h.act.t:null}
const s1=startup(1),sd=startup();
ok(s1!=null&&sd!=null&&Math.abs(s1-sd)<1e-9,'a light attack reaches its active frames in the same real time at any pace: '+s1+' vs '+sd);
ok(attackData(ROSTER[0],0,false).a0<.1,'light startup stays under 0.1 s: '+attackData(ROSTER[0],0,false).a0.toFixed(3));
// walking and jumping are slower: 1 s of holding right moves the hero less
function walk(pace){const {S,h}=arena(pace);h.x=-9;for(let i=0;i<60;i++)step(S,DT,{[h.id]:{r:1,pc:{}}});return h.x+9}
ok(Math.abs(walk()/walk(1)-WORLD_SPEED)<.05,'hero walking follows the world speed: '+walk(1).toFixed(2)+' -> '+walk().toFixed(2));
// a cooldown still runs in real time (a press stays instant)
{const {S,h}=arena();h.cd[0]=3;for(let i=0;i<60;i++)step(S,DT,{[h.id]:{pc:{}}});ok(Math.abs(h.cd[0]-2)<.15,'cooldowns run in real time: '+h.cd[0].toFixed(2))}
// UC-SBF26 (RJ 12-11: "slow down the action a bit more by twenty percent except light punch")
ok(Math.abs(WORLD_SPEED-.48)<1e-9,'UC-SBF26 1: the world is 20 % slower than the 12-10 pace of .6: '+WORLD_SPEED);
ok(Math.abs(ACTION_SPEED-.8)<1e-9,'UC-SBF26 2: hero actions other than the light run at .8: '+ACTION_SPEED);
const ID=n=>ROSTER.findIndex(r=>r.n===n);
function hero(name,o={}){const S=newState(o);const h=addHero(S,{ch:ID(name)});pickBoss(S,'champion');Object.assign(S.boss,{state:'idle',st:0,rise:S.boss.rest,next:999,supT:999});h.x=0;h.inv=99;h.mana=h.mm=9999;h.cd=[0,0,0];return {S,h}}
const hold=(S,h,k)=>({[h.id]:{pc:{[k]:1}}});
// real steps an action lives after its press (act or super)
function lives(name,k,o){const {S,h}=hero(name,o);step(S,DT,hold(S,h,k));let n=0;while(n<3000&&(h.act||h.sup)){S.boss.next=999;step(S,DT,hold(S,h,k));n++}return n}
// UC-SBF26 3: the light act takes the same real steps whatever the action pace
for(const nm of ['Storm','Titan','Hawk']){const d=lives(nm,'a',{}),f=lives(nm,'a',{actPace:.5});ok(d===f&&d>0,'UC-SBF26 3: '+nm+' light lives '+d+' steps at the default and '+f+' at actPace .5')}
// UC-SBF26 2: heavy, special and super take 1/ACTION_SPEED as long as at action pace 1 (one step of rounding)
for(const nm of ['Storm','Blade','Titan'])for(const k of ['hv','s0','s2']){const one=lives(nm,k,{actPace:1}),d=lives(nm,k,{});
 ok(one>0&&Math.abs(d-one/ACTION_SPEED)<=1.5,'UC-SBF26 2: '+nm+' '+k+' lives '+one+' steps at pace 1 and '+d+' now (expected about '+(one/ACTION_SPEED).toFixed(1)+')')}
// UC-SBF26 3b: S.actPace pins the action clock without touching the world clock
{const {S}=hero('Storm',{actPace:1});ok(S.actPace===1&&S.pace===undefined,'UC-SBF26 3b: newState({actPace}) sets only S.actPace')}
// UC-SBF26 2: a delay a hero's ability sets (Storm's Sky Bolt bolts) waits on the action clock; the boss takes the first bolt later
function firstBolt(o){const {S,h}=hero('Storm',o);const hp=S.boss.hp;step(S,DT,hold(S,h,'s1'));let n=0;while(n<300&&S.boss.hp>=hp){S.boss.next=999;step(S,DT,hold(S,h,'s1'));n++}return n}
{const one=firstBolt({actPace:1}),d=firstBolt({});ok(one>0&&Math.abs(d-one/ACTION_SPEED)<=1.5,'UC-SBF26 2: Sky Bolt first bolt after '+one+' steps at pace 1, '+d+' now')}
// UC-SBF26 2+3: a special's shot flies on the action clock, a light shot in real time
function flight(name,k,o){const R=Math.random;let q=7;Math.random=()=>(q=(q*1664525+1013904223)>>>0)/4294967296;try{return flight1(name,k,o)}finally{Math.random=R}}   // a shot's aim has random jitter: the same seed for both paces
function flight1(name,k,o){const {S,h}=hero(name,o);h.x=-6;step(S,DT,hold(S,h,k));const p=S.projs.find(p=>p.team==='hero');if(!p)return -1;let n=0;while(n<600&&S.projs.includes(p)){S.boss.next=999;step(S,DT,hold(S,h,k));n++}return n}
{const one=flight('Frost','s0',{actPace:1}),d=flight('Frost','s0',{});ok(one>0&&Math.abs(d-one/ACTION_SPEED)<=1.5,'UC-SBF26 2: the Ice Lance flies '+one+' steps at pace 1, '+d+' now')}
{const one=flight('Hawk','a',{actPace:1}),d=flight('Hawk','a',{});ok(one>0&&d===one,'UC-SBF26 3: a light arrow flies '+one+' steps at pace 1 and '+d+' now')}
// UC-SBF26 2 (decision): a cooldown still runs in real seconds after a slower special
{const {S,h}=hero('Storm');step(S,DT,hold(S,h,'s0'));const c0=h.cd[0];for(let i=0;i<60;i++)step(S,DT,hold(S,h,'s0'));ok(c0>0&&Math.abs(c0-h.cd[0]-1)<.05,'UC-SBF26 2: the Thunder Dash cooldown drops 1 s in 60 steps: '+c0.toFixed(2)+' -> '+h.cd[0].toFixed(2))}
console.log('pace numbers: boss sweep wind-up',w1.toFixed(2),'->',wd.toFixed(2),'s; light startup',s1&&s1.toFixed(3),'->',sd&&sd.toFixed(3),'s');
if(!process.argv[1]||process.argv[1].endsWith('sim.pace.test.mjs')){console.log(fails?fails+' FAILED':'sim.pace: all passed');process.exit(fails?1:0)}
