// pacing (RJ 12-10: "slow it down quite considerably, but make the punches fast"): the world runs at WORLD_SPEED of real time, the hero's own swing does not.
import {ROSTER,BOSSES,newState,addHero,step,pickBoss,forceAttack,attackData,WORLD_SPEED} from './sim.js';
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
console.log('pace numbers: boss sweep wind-up',w1.toFixed(2),'->',wd.toFixed(2),'s; light startup',s1&&s1.toFixed(3),'->',sd&&sd.toFixed(3),'s');
if(!process.argv[1]||process.argv[1].endsWith('sim.pace.test.mjs')){console.log(fails?fails+' FAILED':'sim.pace: all passed');process.exit(fails?1:0)}
