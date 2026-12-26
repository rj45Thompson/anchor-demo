// minions (RJ 12-10): shield-bearers block heavies, quick hits break their guard, grunts telegraph and can be jumped, ranged basics clear them,
// Brood spits a wave and waits while one stands. Each check plants a minion, steps the real sim and reads the result.
import {ROSTER,newState,addHero,step,pickBoss,forceAttack,snapshot,MOB,guardedFor,WORLD_SPEED} from './sim.js';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL mobs:',m)}};
const DT=1/60;
function quiet(hero='Storm'){const S=newState();const h=addHero(S,{ch:ROSTER.findIndex(r=>r.n===hero)});pickBoss(S,'champion');
 Object.assign(S.boss,{state:'idle',st:0,rise:S.boss.rest,next:999,supT:999});h.inv=999;h.hp=h.maxHp=99999;h.x=0;h.face=1;for(let i=0;i<10;i++)step(S,DT,{[h.id]:{pc:{...h.pc}}});S.fx.length=0;return {S,h}}
const plant=(S,k,x)=>{const m={id:900+S.mobs.length,k,x,y:0,vy:0,vx:0,face:-1,hp:MOB[k].hp,max:MOB[k].hp,cd:99,wind:0,hurt:0,stun:0,guard:MOB[k].guard||0};S.mobs.push(m);return m};
const tap=(S,h,k)=>{step(S,DT,{[h.id]:{pc:{...h.pc,[k]:(h.pc[k]||0)+1}}})};
const idle=(S,h,n=1)=>{for(let i=0;i<n;i++)step(S,DT,{[h.id]:{pc:{...h.pc}}})};
const swing=(S,h,k)=>{tap(S,h,k);let i=0;while(h.act&&i++<90)idle(S,h);idle(S,h,2)};
// a guarding shield-bearer within 4 turns a heavy on the boss away; the boss takes nothing
{const {S,h}=quiet();const m=plant(S,'shield',-3);m.cd=99;ok(guardedFor(S,h),'a shield-bearer at 3 guards the hero');const hp=S.boss.hp;swing(S,h,'hv');
 ok(S.boss.hp===hp,'a heavy on the boss is blocked while guarded ('+(hp-S.boss.hp)+' damage)');ok(S.fx.some(e=>e[0]==='tx'&&e[1]==='BLOCKED'),'the block is shown')}
// out of the guard's reach the heavy lands
{const {S,h}=quiet();plant(S,'shield',-6);const hp=S.boss.hp;swing(S,h,'hv');ok(S.boss.hp<hp,'a shield-bearer 6 away does not block')}
// light hits break the guard (3), a medium counts 2; a heavy into the guard is blocked and breaks nothing
{const {S,h}=quiet();const m=plant(S,'shield',0);const at=()=>{h.x=-1;h.face=1;m.x=-.1};at();swing(S,h,'hv');ok(m.guard===3&&m.hp===m.max,'a heavy into a raised guard does nothing');
 at();swing(S,h,'m');ok(m.guard===1,'a medium takes 2 guard (left '+m.guard+')');at();swing(S,h,'a');ok(m.guard<=0&&m.stun>0,'a light breaks the last point: stunned');
 const hp=m.hp;at();swing(S,h,'a');ok(m.hp<hp,'a stunned shield-bearer takes damage');ok(!guardedFor(S,h),'a stunned shield-bearer guards nothing')}
// a grunt telegraphs: it hits a hero standing on the walkway, misses one in the air
{const {S,h}=quiet();h.inv=0;const g=plant(S,'grunt',.8);g.cd=0;idle(S,h,2);ok(g.wind>0,'the grunt winds up first');const hp=h.hp;idle(S,h,Math.ceil(.6/WORLD_SPEED/DT));ok(h.hp<hp,"the wind-up hits a grounded hero")}   // UC-SBF26: the wind-up is world time: .55 WORLD s (fair-warning: at least .45 s visible) (was 40 steps = .4 world s at world speed .6)
{const {S,h}=quiet();h.inv=0;const g=plant(S,'grunt',.8);g.cd=0;idle(S,h,2);tap(S,h,'u');const hp=h.hp;idle(S,h,30);ok(h.hp===hp,'jumping the wind-up dodges it')}
// ranged basics clear the walkway first
{const {S,h}=quiet('Hawk');const g=plant(S,'grunt',4);const hp=S.boss.hp,mhp=g.hp;swing(S,h,'a');ok(g.hp<mhp&&S.boss.hp===hp,'a ranged basic hits the nearby minion, not the boss')}
// Brood spits a wave, and is skipped while two minions still stand; the snapshot carries them
{const {S,h}=quiet();forceAttack(S,'brood');idle(S,h,120);ok(S.mobs.length>=2&&S.mobs.some(m=>m.k==='shield'),'Brood spawns grunts and a shield-bearer ('+S.mobs.length+')');
 const n=S.mobs.length;forceAttack(S,'brood');idle(S,h,120);ok(S.mobs.length<=n,'Brood waits while a wave stands');ok(snapshot(S).mb.length===S.mobs.length,'the snapshot carries the minions')}
if(!fails)console.log('PASS mobs: guards block heavies, light/medium break guards, stun, grunts telegraph and can be jumped, ranged clears, Brood waves');
