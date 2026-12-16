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
function light(S,h,want){tap(S,h,'a');let i=0;while((h.act||(h.str?h.str.s.length:0)<want)&&i++<240)idle(S,h);return h.str?h.str.s.length:0}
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
 for(const k of ['m']){const {S,h}=quiet(n);light(S,h,1);light(S,h,2);tap(S,h,k);ok(!h.str,n+' '+k+' resets the string');settle(S,h);ok(!third(S,h),n+' no finisher after '+k)}
 {const {S,h}=quiet(n);light(S,h,1);light(S,h,2);tap(S,h,'s0');ok(!h.str,n+' a special resets the string')}
 {const {S,h}=quiet(n);let fin=false;for(let i=0;i<360;i++){one(S,h,{a:1,pc:{...h.pc}});if((h.act&&h.act.fin)||S.projs.some(p=>p.fin))fin=true}ok(!fin&&!h.str,n+' held jabs never count')}
}
{const {S,h}=quiet('Storm');h.x=10;idle(S,h,2);for(let j=0;j<2;j++){tap(S,h,'a');settle(S,h);h.x=10}ok(!h.str,'whiffed lights do not count');ok(!third(S,h),'no finisher after whiffs')}
// rj-chain-2: the strings with a heavy in them, for every hero. press = one press, run until it is over (and, for a counted one, counted).
const press=(S,h,k,want)=>{h.x=0;tap(S,h,k);let i=0;while((h.act||(h.str?h.str.s:'')!==want)&&i++<360)idle(S,h);return h.str?h.str.s:''};
function last(S,h,k){h.x=0;tap(S,h,k);return h.act?(h.act.k==='atk'?h.act.fin:(S.projs.find(p=>p.team==='hero'&&p.fin)||{}).fin):null}
const A='a',H='hv';
for(const r of ROSTER){const s=STRINGS[r.n];ok(new Set([s.n,s.up,s.mid,s.end]).size===4,r.n+' four names of its own');
 for(const [key,ks,pre,w] of [['up',[A,A,H],['L','LL'],2],['mid',[A,H,A],['L','LH'],1],['end',[H,H,H],['H','HH'],2]]){
  {const {S,h}=quiet(r.n);ok(press(S,h,ks[0],pre[0])===pre[0],r.n+' '+key+' first press counts');ok(press(S,h,ks[1],pre[1])===pre[1],r.n+' '+key+' second press counts');seen=[];
   ok(last(S,h,ks[2])===key,r.n+' third press is '+s[key]);ok(h.act&&h.act.w===w,r.n+' '+key+' has weight '+w);ok(!h.str,r.n+' '+key+' starts over');
   let i=0;while(!seen.includes(s[key])&&i++<360)idle(S,h);ok(seen.includes(s[key]),r.n+' shows '+s[key]+' when it lands');
   if(key==='up')ok(h.vy>0&&!h.ground,r.n+' hops after the launch');
   settle(S,h);idle(S,h,30);ok(seen.filter(x=>x===s[key]).length===1,r.n+' shows '+s[key]+' once')}
 }}
ok(new Set(Object.values(STRINGS).flatMap(s=>[s.n,s.up,s.mid,s.end])).size===ROSTER.length*4,'all string names differ');
// minions, with a melee hero standing by one
function withMob(ks,pre,guard){const {S,h}=quiet('Storm');press(S,h,ks[0],pre[0]);press(S,h,ks[1],pre[1]);idle(S,h,2);
 h.y=0;h.vy=0;h.face=1;const m={id:9,k:guard?'shield':'grunt',x:h.x+.9,y:0,vy:0,vx:0,face:-1,hp:9999,max:9999,cd:99,wind:0,hurt:0,stun:0,guard:guard||0};
 tap(S,h,ks[2]);const fin=h.act&&h.act.fin;S.mobs.push(m);
 let i=0,vy=0;while(i++<120&&m.hp===9999&&m.guard===(guard||0)&&!m.stun){Object.assign(S.boss,{state:'idle',st:0,next:999,supT:999});S.mobs=[m];m.x=h.x+.9;step(S,DT,{[h.id]:{pc:{...h.pc}}});vy=Math.max(vy,m.vy);S.fx.length=0}
 return {fin,m,vy}}
{const u=withMob([A,A,H],['L','LL']);ok(u.fin==='up'&&u.vy>11,'the launcher throws a minion higher than a plain heavy (vy '+u.vy+')')}
{const g=withMob([A,H,A],['L','LH'],4);ok(g.fin==='mid'&&g.m.stun>0,'the middle-heavy string shatters a guard of 4')}
{const g=withMob([H,H,H],['H','HH'],4);ok(g.fin==='end'&&g.m.stun>0,'the heavy ender shatters a guard of 4')}
{const g=withMob([A,A,H],['L','LL'],4);ok(g.fin==='up'&&!g.m.stun&&g.m.guard===4,'the launcher does not go through a guard')}
{const {S,h}=quiet('Storm');press(S,h,H,'H');press(S,h,H,'HH');idle(S,h,Math.ceil(STR_WIN/DT)+2);ok(!h.str,'a heavy string lapses too');ok(!last(S,h,H),'no ender after a lapse')}
{const {S,h}=quiet('Storm');press(S,h,H,'H');press(S,h,A,'L');ok(h.str&&h.str.s==='L','heavy then light keeps only the light')}
{const {S,h}=quiet('Storm');h.cpu=1;let got=false;for(let j=0;j<6;j++){h.x=0;tap(S,h,'hv');if(h.act&&h.act.fin)got=true;settle(S,h);if(h.str)got=true}ok(!got,'a CPU ally\'s heavies make no string')}
if(!fails)console.log('PASS chain: a finisher for each of '+ROSTER.length+' heroes; lapse, medium, special, held jabs and whiffs give none; launcher, middle-heavy and heavy ender for every hero');