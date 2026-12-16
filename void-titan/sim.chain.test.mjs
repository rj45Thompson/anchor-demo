// rj-chain-1 (RJ 12-16): input strings. Every hero: light, light (both connect), light = that hero's finisher; lapse, other presses, whiffs and held jabs give none.
import {ROSTER,newState,addHero,step,pickBoss,STRINGS,STR_WIN} from './sim.js';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL chain:',m)}};
const DT=1/60;let seen=[];
function quiet(n){const S=newState();const h=addHero(S,{ch:ROSTER.findIndex(r=>r.n===n)});pickBoss(S,'champion');S.T={S,h};idle(S,h,10);h.x=0;return {S,h}}
function one(S,h,I){Object.assign(S.boss,{state:'idle',st:0,rise:S.boss.rest,next:999,supT:999,hp:S.boss.max,wall:0});S.mobs=[];h.inv=999;h.hp=h.maxHp=99999;h.mana=h.mm;step(S,DT,{[h.id]:I});for(const e of S.fx)if(e[0]==='tx')seen.push(e[1]);S.fx.length=0}
function idle(S,h,n=1){for(let i=0;i<n;i++)one(S,h,{pc:{...h.pc}})}
const tap=(S,h,k)=>one(S,h,{pc:{...h.pc,[k]:(h.pc[k]||0)+1}});
const settle=(S,h)=>{let i=0;while(h.act&&i++<240)idle(S,h)};
// one pressed light, run until it has been counted (a shot has to fly first) and the act is over
function light(S,h,want){tap(S,h,'a');let i=0;while((h.act||(h.str?h.str.n:0)<want)&&i++<240)idle(S,h);return h.str?h.str.n:0}
function third(S,h){tap(S,h,'a');return !!h.act&&(h.act.k==='atk'?!!h.act.fin:S.projs.some(p=>p.team==='hero'&&p.fin))}
ok(Object.keys(STRINGS).length===ROSTER.length,'one string per hero');
ok(new Set(Object.values(STRINGS).map(s=>s.n)).size===ROSTER.length,'every finisher name is its own');
for(const r of ROSTER){const s=STRINGS[r.n];ok(!!s,r.n+' has a string');if(!s)continue;
 {const {S,h}=quiet(r.n);ok(light(S,h,1)===1,r.n+' first light counts');ok(light(S,h,2)===2,r.n+' second light counts');seen=[];
  ok(third(S,h),r.n+' third light is the finisher');ok(h.act&&h.act.w===1,r.n+' the finisher has medium weight');ok(!h.str,r.n+' the string starts over after its finisher');
  if(r.melee)ok(h.act.v===2,r.n+' the finisher uses the big swing');
  let i=0;while(!seen.includes(s.n)&&i++<300)idle(S,h);ok(seen.includes(s.n),r.n+' shows '+s.n+' when it lands');
  ok(seen.filter(x=>x===s.n).length===1,r.n+' shows the name once')}
 {const {S,h}=quiet(r.n);light(S,h,1);light(S,h,2);idle(S,h,Math.ceil(STR_WIN/DT)+2);ok(!h.str,r.n+' the window lapses');ok(!third(S,h),r.n+' no finisher after a lapse')}
}
for(const n of ['Storm','Frost']){
 for(const k of ['m','hv']){const {S,h}=quiet(n);light(S,h,1);light(S,h,2);tap(S,h,k);ok(!h.str,n+' '+k+' resets the string');settle(S,h);ok(!third(S,h),n+' no finisher after '+k)}
 {const {S,h}=quiet(n);light(S,h,1);light(S,h,2);tap(S,h,'s0');ok(!h.str,n+' a special resets the string')}
 {const {S,h}=quiet(n);let fin=false;for(let i=0;i<360;i++){one(S,h,{a:1,pc:{...h.pc}});if((h.act&&h.act.fin)||S.projs.some(p=>p.fin))fin=true}ok(!fin&&!h.str,n+' held jabs never count')}
}
{const {S,h}=quiet('Storm');h.x=10;idle(S,h,2);for(let j=0;j<2;j++){tap(S,h,'a');settle(S,h);h.x=10}ok(!h.str,'whiffed lights do not count');ok(!third(S,h),'no finisher after whiffs')}
if(!fails)console.log('PASS chain: a finisher for each of '+ROSTER.length+' heroes; lapse, medium, heavy, special, held jabs and whiffs give none');