// UC-SBF28 1 (polish/UC_CRITS.md): critical hits are decided in the sim on its own seeded stream. The rate over 10k rolls, the same seed gives
// the same crits, the coin stream is not shifted, the 1.75x through the real hit path (boss fight and team versus), and the 'crit' event.
import {ROSTER,newState,addHero,step,pickBoss,CRIT,critRoll} from './sim.js';
import {startVersus} from './versus.js';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL crit:',m)}};
const DT=1/60,ID=n=>ROSTER.findIndex(r=>r.n===n),H={id:1};
// 1. the rates over 10 000 rolls (binomial sd ~0.003, the band is about 3 sd)
for(const [o,want,name] of [[{w:0},CRIT.base,'light'],[{w:1},CRIT.base,'medium'],[{w:2},CRIT.heavy,'heavy'],[{},CRIT.heavy,'special'],[{big:1},CRIT.heavy,'big']]){
 const S=newState();let n=0;for(let i=0;i<10000;i++)if(critRoll(S,H,o)>1)n++;const r=n/10000;ok(Math.abs(r-want)<.01,name+' crit rate '+r.toFixed(4)+' is '+want)}
ok(CRIT.base===.08&&CRIT.heavy===.12&&CRIT.mul===1.75,'the named constants are 8 %, 12 %, 1.75x');
// 2. never on a dot, a saw tick, a quiet hit, without a hero, or with S.noCrit
{const S=newState();let n=0;for(let i=0;i<2000;i++)for(const o of [{dot:1},{saw:1},{quiet:1}])if(critRoll(S,H,o)>1)n++;for(let i=0;i<500;i++)if(critRoll(S,null,{})>1)n++;S.noCrit=1;for(let i=0;i<500;i++)if(critRoll(S,H,{w:2})>1)n++;ok(n===0,'no crit on a dot, a saw tick, a quiet hit, no hero or noCrit ('+n+')')}
// 3. the same seed gives the same crits; another seed gives others; the coin stream (S.cs) is untouched
{const seq=S=>Array.from({length:400},()=>critRoll(S,H,{w:2})>1?1:0).join('');const A=newState(),B=newState(),C=newState();C.cs=12345;const cs0=A.cs;
 const a=seq(A),b=seq(B),c=seq(C);ok(a===b,'the same seed gives the same crits');ok(a!==c,'another seed gives other crits');ok(A.cs===cs0,'the coin stream S.cs is not shifted by a crit roll')}
// a stream state that makes the NEXT roll a crit (or not): found by trying, so the tests below know what the hit will do
function nextRoll(S,crit){for(let k=1;k<100000;k++){const T={cs:S.cs,crs:k};if((critRoll(T,H,{w:2})>1)===crit){S.crs=k;return}}throw new Error('no stream state found')}
// 4. the boss fight: a heavy that crits takes 1.75x and announces it; the same heavy without a crit does not
function heavy(crit){const S=newState();const a=addHero(S,{ch:ID('Blade')});pickBoss(S,'champion');Object.assign(S.boss,{state:'idle',st:0,rise:S.boss.rest,next:999,supT:999});
 a.inv=999;a.hp=a.maxHp=99999;a.face=1;a.x=-1;for(let i=0;i<10;i++)step(S,DT,{});S.fx.length=0;nextRoll(S,crit);const hp=S.boss.hp;let ev=null;
 step(S,DT,{[a.id]:{pc:{...a.pc,hv:(a.pc.hv||0)+1}}});for(let i=0;i<60;i++){step(S,DT,{});for(const e of S.fx)if(e[0]==='crit'&&!ev)ev=e;S.fx.length=0;if(S.boss.hp<hp)break}
 return {loss:hp-S.boss.hp,ev,id:a.id}}
{const n=heavy(false),c=heavy(true);ok(n.loss>0,'the plain heavy lands ('+n.loss+')');ok(!n.ev,'no crit event without a crit');
 ok(Math.abs(c.loss/n.loss-CRIT.mul)<.03,'a crit heavy takes 1.75x ('+c.loss+' vs '+n.loss+')');ok(c.ev&&c.ev[1]===c.id&&c.ev[4]>0,'the crit event names the hitter and the damage ('+JSON.stringify(c.ev)+')')}
// 5. team versus: a crit heavy adds 1.75x the percent and is announced the same way (UC-SBF28 1a)
function vsHeavy(crit){const S=newState();startVersus(S,{players:[{ch:ID('Blade'),team:0},{ch:ID('Aegis'),team:1}],stage:'champion'});const [a,t]=S.heroes;
 for(let i=0;i<5;i++)step(S,DT,{});for(const h of S.heroes){h.inv=0;h.spawnT=0;h.y=0;h.vx=0;h.ground=true}a.x=0;t.x=1.1;a.face=1;t.face=-1;t.pct=0;S.fx.length=0;nextRoll(S,crit);let ev=null;
 step(S,DT,{[a.id]:{pc:{...a.pc,hv:(a.pc.hv||0)+1}}});for(let i=0;i<60;i++){step(S,DT,{});for(const e of S.fx)if(e[0]==='crit'&&!ev)ev=e;S.fx.length=0;if(t.pct>0)break}return {pct:t.pct,ev}}
{const n=vsHeavy(false),c=vsHeavy(true);ok(n.pct>0,'the versus heavy lands ('+n.pct+' %)');ok(!n.ev,'no versus crit event without a crit');
 ok(c.pct>n.pct*1.6&&c.pct<=n.pct*1.75+.2,'a versus crit adds about 1.75x the percent ('+c.pct+' vs '+n.pct+')');ok(!!c.ev,'a versus crit is announced')}
console.log(fails?fails+' crit checks FAILED':'PASS crit: rates over 10k rolls (5 kinds), never on dot/saw/quiet/noCrit, same seed same crits, coin stream untouched, 1.75x boss + versus, the crit event');
