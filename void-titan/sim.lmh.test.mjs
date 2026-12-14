// lmh-attacks + controls-feel (RJ 12-10): light / medium / heavy frame data, the 0.35 s input buffer, and target combos (light -> heavy cancel).
import {ROSTER,newState,addHero,step,pickBoss,attackData} from './sim.js';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL lmh:',m)}};
const DT=1/60;
// frame data, every melee hero: light starts fastest and has the best damage per second, heavy hits hardest
for(const r of ROSTER.filter(r=>r.melee)){const L=attackData(r,0,false),M=attackData(r,1),H=attackData(r,2);
 ok(L.a0<M.a0&&M.a0<=H.a0,r.n+' startup order light<medium<=heavy');ok(L.dmg<M.dmg&&M.dmg<H.dmg,r.n+' damage order');
 ok(L.dmg/L.dur>=Math.max(M.dmg/M.dur*.8,H.dmg/H.dur*.8),r.n+' light damage per second is competitive');ok(L.dur<.3,r.n+' light is quick ('+L.dur.toFixed(2)+' s)')}
function quiet(){const S=newState();const h=addHero(S,{ch:ROSTER.findIndex(r=>r.n==='Storm')});pickBoss(S,'champion');
 Object.assign(S.boss,{state:'idle',st:0,rise:S.boss.rest,next:999,supT:999});h.inv=999;h.hp=h.maxHp=99999;h.x=0;for(let i=0;i<10;i++)step(S,DT,{[h.id]:{pc:{...h.pc}}});return {S,h}}
const tap=(S,h,k)=>{step(S,DT,{[h.id]:{pc:{...h.pc,[k]:(h.pc[k]||0)+1}}});S.fx.length=0};
const idle=(S,h,n=1)=>{for(let i=0;i<n;i++){step(S,DT,{[h.id]:{pc:{...h.pc}}});S.fx.length=0}};
// each button starts its own weight at once
for(const [k,w] of [['a',0],['m',1],['hv',2]]){const {S,h}=quiet();tap(S,h,k);ok(h.act&&h.act.w===w,'press '+k+' starts weight '+w+' (got '+(h.act&&h.act.w)+')')}
// the buffer: a heavy pressed mid-light (before the light connects) is not lost - it starts the moment the light ends
// a whiffed light (out of reach) can NOT be cancelled
{const {S,h}=quiet();h.x=10;idle(S,h,2);tap(S,h,'a');idle(S,h,Math.round(h.act.d.a1/DT)+1);tap(S,h,'hv');ok(h.act&&h.act.w===0,'a whiffed light does not cancel into heavy')}
// (a WHIFFED light, out of reach, so no cancel can be what starts the heavy; pressed in the swing's last 0.08 s)
{const {S,h}=quiet();h.x=10;idle(S,h,2);tap(S,h,'a');const dur=h.act.dur;while(h.act&&h.act.t<dur-.08)idle(S,h);ok(h.act&&h.act.w===0&&!h.act.con,'light whiffs');tap(S,h,'hv');let n=0;
 while(!(h.act&&h.act.w===2)&&n<20){idle(S,h);n++}ok(h.act&&h.act.w===2&&n<=6,'a heavy pressed late in a whiffed light fires as soon as it ends (buffer), after '+n+' steps')}
// a press older than the buffer window is dropped
{const {S,h}=quiet();tap(S,h,'hv');tap(S,h,'a');const end=h.act.dur;idle(S,h,Math.round((end+.25)/DT));ok(!h.act||h.act.w!==0,'a light pressed 0.35 s+ before the heavy ends is dropped')}
{const {S,h}=quiet();h.x=10;tap(S,h,'hv');idle(S,h,Math.round((h.act.dur/.8-.3)/DT));tap(S,h,'a');idle(S,h,Math.round(.35/DT));ok(h.act&&h.act.w===0,'a light pressed 0.3 s before a whiffed heavy ends is kept')}
// target combo: once the light connects, a heavy press cancels straight into the heavy before the light's recovery ends
{const {S,h}=quiet();tap(S,h,'a');const d=h.act.d;let i=0;while(h.act&&!h.act.con&&i++<60)idle(S,h);ok(h.act&&h.act.con,'light connects');
 const t=h.act.t;tap(S,h,'hv');ok(h.act&&h.act.w===2&&t<d.dur,'a connected light cancels into heavy (t '+t.toFixed(2)+' of '+d.dur.toFixed(2)+')')}
// no cancel downward: heavy connected, a light press waits for the heavy to end
{const {S,h}=quiet();tap(S,h,'hv');let i=0;while(h.act&&h.act.hit===0&&i++<90)idle(S,h);tap(S,h,'a');ok(h.act&&h.act.w===2,'a light does not cancel a heavy')}
// a hero taking a hit shows its damage number, holds the view and is heard (guards the 12-10 slip where an inline comment swallowed the number)
{const {S,h}=quiet();h.inv=0;S.fx.length=0;S.projs.push({team:'boss',k:'shard',x:h.x,y:.5,z:0,vx:0,vy:0,vz:0,t:1.25,l:9,col:'#fff',s:1});step(S,DT,{[h.id]:{pc:{...h.pc}}});
 const has=k=>S.fx.some(e=>e[0]===k);ok(S.fx.some(e=>e[0]==='tx'&&String(e[1]).startsWith('-')),'a hurt hero shows a damage number (fx tx "-d")');ok(S.fx.some(e=>e[0]==='k'&&e[2]>=.06),'a hurt hero holds the view (fx k with a hold)');ok(has('vo'),'a hurt hero is voiced (fx vo)')}
// sfx-more: a target-combo cancel is heard (fx s 'combo')
{const {S,h}=quiet();tap(S,h,'a');let i=0;while(h.act&&!h.act.con&&i++<60)idle(S,h);step(S,DT,{[h.id]:{pc:{...h.pc,hv:(h.pc.hv||0)+1}}});ok(S.fx.some(e=>e[0]==='s'&&e[1]==='combo'),'a target-combo cancel plays the combo sound');S.fx.length=0}
if(!fails)console.log('PASS lmh: frame data order for every melee hero, buttons, 0.35 s buffer, target combo light->heavy, no downward cancel');
