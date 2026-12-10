// counter-hit (h-combat 12-10): a heavy that lands while the boss winds up an attack pays 1.5x and is named COUNTER!; a light does not; a heavy at idle does not.
import {ROSTER,newState,addHero,step,pickBoss,forceAttack,cpuInput} from './sim.js';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL counter:',m)}};
const DT=1/60,ID=n=>ROSTER.findIndex(r=>r.n===n);
const press=(h,k)=>({[h.id]:{pc:{...h.pc,[k]:(h.pc[k]||0)+1}}});
function one(atk){const S=newState();const a=addHero(S,{ch:ID('Blade')});pickBoss(S,'champion');
 Object.assign(S.boss,{state:'idle',st:0,rise:S.boss.rest,next:999,supT:999});a.inv=999;a.hp=a.maxHp=99999;a.face=1;a.x=-1;
 for(let i=0;i<10;i++)step(S,DT,{});S.fx.length=0;if(atk)forceAttack(S,atk);return {S,a}}
// returns {loss, counter, still}: boss hp lost and whether COUNTER! showed, over the 1 s after the key
function hit(atk,key){const {S,a}=one(atk);const hp=S.boss.hp;let counter=false;step(S,DT,press(a,key));for(let i=0;i<60;i++){step(S,DT,{});if(S.fx.some(e=>e[0]==='w'&&e[1]==='COUNTER!'))counter=true;S.fx.length=0}return {loss:hp-S.boss.hp,counter,state:S.boss.state}}
const idle=hit(null,'hv'),wind=hit('sweep','hv'),light=hit('sweep','a');
ok(!idle.counter&&idle.loss>0,'a heavy at idle is no COUNTER (loss '+idle.loss+')');
ok(wind.counter,'a heavy into the sweep wind-up is a COUNTER!');
ok(wind.loss>idle.loss*1.4&&wind.loss<idle.loss*1.6,'the counter pays 1.5x ('+wind.loss+' vs '+idle.loss+')');
ok(!light.counter,'a light into a wind-up is no COUNTER');
ok(wind.state==='sweep'||wind.state==='idle','the counter does not stagger the attack (state '+wind.state+')');
// after the attack has fired the window is closed
{const {S,a}=one('sweep');S.boss.fired=1;let c=false;step(S,DT,press(a,'hv'));for(let i=0;i<60;i++){step(S,DT,{});if(S.fx.some(e=>e[0]==='w'&&e[1]==='COUNTER!'))c=true;S.fx.length=0}ok(!c,'no COUNTER once the attack has fired')}
// cpu-duo: with only CPU heroes (melee Blade+Aegis, ranged Frost+Lumen) a DUO STRIKE happens in every 60 s fight; the ranged heavy counts too
for(const pair of [['Blade','Aegis'],['Frost','Lumen'],['Blade','Frost']]){let duo=0;
 for(let k=0;k<3;k++){const S=newState();for(const n of pair)addHero(S,{ch:ID(n),cpu:true});pickBoss(S,'vharaxis');
  for(let i=0;i<60*60&&S.phase==='play';i++){const inp={};for(const h of S.heroes)inp[h.id]=cpuInput(S,h,DT);step(S,DT,inp);for(const e of S.fx)if(e[0]==='w'&&e[1]==='DUO STRIKE!')duo++;S.fx.length=0}}
 ok(duo>=3,'CPU '+pair.join('+')+' make DUO STRIKES (got '+duo+' in 3 fights)')}
// a CPU answers a teammate's heavy within 0.4 s: a player heavy starts, the CPU ally has pressed heavy by then
{const R=Math.random;Math.random=()=>.99;   // no chance heavy: only the answer to the teammate can press it
 const S=newState();const p=addHero(S,{ch:ID('Blade')}),c=addHero(S,{ch:ID('Aegis'),cpu:true});pickBoss(S,'champion');Object.assign(S.boss,{state:'idle',st:0,rise:S.boss.rest,next:999,supT:999});
 for(const h of [p,c]){h.inv=999;h.hp=h.maxHp=99999}p.x=-1;c.x=1;c.face=-1;p.face=1;for(let i=0;i<10;i++)step(S,DT,{});
 const hv0=c.pc.hv;let when=-1;step(S,DT,{[p.id]:{pc:{...p.pc,hv:(p.pc.hv||0)+1}},[c.id]:cpuInput(S,c,DT)});const t0=S.t;
 for(let i=0;i<40&&when<0;i++){const I=cpuInput(S,c,DT);step(S,DT,{[c.id]:I});if(I.pc.hv>hv0)when=S.t-t0}
 Math.random=R;ok(when>=0&&when<=.45,'the CPU ally pressed heavy within 0.4 s of the player heavy ('+when.toFixed(2)+' s)')}
if(!fails)console.log('PASS counter+cpu-duo: a heavy into a wind-up pays 1.5x and is named; CPU allies answer a teammate heavy and make DUO STRIKES');
