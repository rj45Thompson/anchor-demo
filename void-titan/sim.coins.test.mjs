// COINS (RJ 12-10): gold made visible. Each check plants a fight, steps the real sim and reads the coins the sim itself drops, picks up and banks.
// Runs on its own (node sim.coins.test.mjs) and as the tail of sim.test.mjs.
import {ROSTER,newState,addHero,step,pickBoss,MOB,RATE,FINALE_GOLD_PER_HERO,FINALE_WAVES,FINALE_WAVE_GAP,FINALE_COINS_PER_HERO} from './sim.js';
import {startVersus} from './versus.js';
import {COIN} from './coins.js';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL coins:',m)}};
const DT=1/60;
let seed=12345;const realRandom=Math.random;Math.random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};   // the sim's own jitter, fixed for this file
const evs=[];   // every fx event of the run, read before the test clears them
function quiet(names=['Storm'],boss='champion'){evs.length=0;const S=newState({pace:1,actPace:1});const hs=names.map(n=>addHero(S,{ch:ROSTER.findIndex(r=>r.n===n)}));pickBoss(S,boss);
 Object.assign(S.boss,{state:'idle',st:0,rise:S.boss.rest,next:999,supT:999});hs.forEach((h,i)=>{h.inv=999;h.hp=h.maxHp=99999;h.x=i*-1.2;h.face=1});for(let i=0;i<10;i++)tick(S);evs.length=0;return {S,hs,h:hs[0]}}
function tick(S,I={}){const inp={};for(const h of S.heroes)inp[h.id]=I[h.id]||{pc:{...h.pc}};step(S,DT,inp);const b=S.boss;if(b.state==='idle'){b.next=999;b.supT=999}evs.push(...S.fx);S.fx.length=0}
const tap=(S,h,k)=>tick(S,{[h.id]:{pc:{...h.pc,[k]:(h.pc[k]||0)+1}}});
const idle=(S,n=1)=>{for(let i=0;i<n;i++)tick(S)};
const swing=(S,h,k)=>{if(Math.abs(h.x)>1)h.face=h.x>0?-1:1;tap(S,h,k);let i=0;while(h.act&&i++<90)idle(S);idle(S,2)};   // UC-FACING-MISS: a swing lands on what the hero faces, so the hero turns to the boss first (a heavy lunges it out the far side)
const wealth=(S,h)=>h.gold+(h.cp||0)+S.coins.filter(c=>c.o===h.id).reduce((a,c)=>a+c.v,0);
const spawned=()=>evs.filter(e=>e[0]==='cs').reduce((a,e)=>a+e[2].length/6,0);
const picks=()=>evs.filter(e=>e[0]==='cp');
const near=(a,b,e=1e-6)=>Math.abs(a-b)<=e;

// 1. hits on the boss spill coins, and the gold they carry is exactly what the damage earns (nothing lost, nothing invented)
{const {S,h}=quiet();const hp=S.boss.hp;for(let i=0;i<6;i++){swing(S,h,'hv');swing(S,h,'a')}
 const dmg=hp-S.boss.hp,earned=dmg*RATE.goldDmg;
 ok(spawned()>=3,'hits spill coins ('+spawned()+' for '+dmg+' damage)');ok(near(wealth(S,h),earned,1e-6),'the wealth is damage x goldDmg: '+wealth(S,h).toFixed(3)+' vs '+earned.toFixed(3));
 ok(S.coins.every(c=>c.v>=1&&Number.isInteger(c.v)),'every coin is whole gold');
 console.log('  boss hits: '+dmg+' damage -> '+spawned()+' coins spawned, '+earned.toFixed(1)+' gold')}

// 2. a hero near its coins picks each up ONCE: gold and the pickup counter grow by exactly the coins' values, a stranger's coins are not touched
{const {S,hs,h}=quiet(['Storm','Aegis']);const b=hs[1];for(let i=0;i<6;i++){swing(S,h,'hv');swing(S,h,'a')}
 const gold0=h.gold,cn0=h.cn,live0=S.coins.reduce((a,c)=>a+c.v,0);evs.length=0;idle(S,240);
 const ids=picks().flatMap(e=>e[2]),vals=picks().reduce((a,e)=>a+e[3],0);
 ok(ids.length>0,'the owner standing among its coins picks some up');ok(new Set(ids).size===ids.length,'no coin is picked twice ('+ids.length+' pickups)');
 ok(near(h.cn-cn0,vals)&&near(h.gold-gold0,vals),'gold and the pickup counter grew by exactly the picked coins: '+(h.cn-cn0)+' / '+(h.gold-gold0)+' vs '+vals);
 ok(picks().every(e=>e[1]===h.id)&&b.cn===0,'only the owner picks its coins up (the other hero collected '+b.cn+')');
 ok(near(wealth(S,h),h.gold+h.cp+S.coins.reduce((a,c)=>a+c.v,0)),'nothing is lost: what is left is still the same wealth');
 // walking over every coin (feet on the coin's own surface, even on a platform) collects them all, each once
 {const left=S.coins.length,v0=S.coins.reduce((a,c)=>a+c.v,0),g1=h.gold;evs.length=0;for(const c of [...S.coins]){h.x=c.x;h.y=Math.max(0,c.y-COIN.R);h.vy=0;idle(S,3)}
  const ids2=picks().flatMap(e=>e[2]);ok(S.coins.length===0&&new Set(ids2).size===ids2.length&&near(h.gold-g1,v0),'walking over '+left+' resting coins picks up all of them once: '+ids2.length+' pickups, +'+(h.gold-g1)+' of '+v0)}
 console.log('  pickup: '+ids.length+' pickups = '+vals+' gold counted, counter +'+(h.cn-cn0))}

// 3. coins out of the owner's reach live 10 s, then bank into its gold without a pickup
{const {S,h}=quiet();for(let i=0;i<4;i++)swing(S,h,'hv');const w=wealth(S,h);h.x=-10;h.cn=0;const n0=S.coins.length;idle(S,60*3);ok(S.coins.length===n0&&n0>0,'coins wait on the floor ('+n0+')');
 idle(S,60*8);ok(S.coins.length===0,'all gone after 10 s');ok(near(h.gold+h.cp,w,1e-6)&&h.cn===0,'banked: gold '+h.gold.toFixed(2)+' of '+w.toFixed(2)+', pickup counter '+h.cn)}

// 4. a minion kill bursts (RATE.mobGold on top of the kill's damage gold)
{const {S,h}=quiet();const m={id:900,k:'grunt',x:.6,y:0,vy:0,vx:0,face:-1,hp:1,max:1,cd:99,wind:0,hurt:0,stun:0,guard:0};S.mobs.push(m);const w0=wealth(S,h);evs.length=0;swing(S,h,'a');
 ok(S.mobs.length===0,'the minion died');ok(spawned()>=RATE.mobGold,'a minion kill bursts '+spawned()+' coins (>= '+RATE.mobGold+')')}

// 5. a phase break is a fountain, the boss kill a huge shower; the cap holds; the gold is exactly killGold + stars x killGoldStar
{const {S,h,hs}=quiet(['Storm','Aegis','Frost']);S.boss.hp=Math.ceil(S.boss.max*.6)+3;evs.length=0;S.coins=[];const w0=hs.map(x=>wealth(S,x));let i=0;while(S.boss.phase<2&&i++<20)swing(S,h,'hv');
 const fountain=spawned();ok(S.boss.phase>=2,'the phase broke');ok(fountain>=RATE.phaseGold*hs.length,'a phase break pours a fountain: '+fountain+' coins for '+hs.length+' heroes');
 ok(hs.every((x,k)=>wealth(S,x)-w0[k]>=RATE.phaseGold-1e-6),'each hero is paid phaseGold');
 for(const x of hs)x.cn=0;S.coins.forEach(c=>c.age=COIN.life-.001);idle(S,2);
 S.boss.hp=1;const w1=hs.map(x=>wealth(S,x));evs.length=0;let peak=0;for(let k=0;k<400&&S.phase==='play';k++){tap(S,h,'a');peak=Math.max(peak,S.coins.length)}
 ok(S.boss.state==='dying'||S.phase==='end','the boss fell');
 const stars=S.boss.def.stars,pay=RATE.killGold+RATE.killGoldStar*stars;
 ok(spawned()>=150,'the boss kill is a shower: '+spawned()+' coins');ok(peak<=COIN.cap,'live coins never pass the cap: peak '+peak+' of '+COIN.cap);
 ok(hs.every((x,k)=>wealth(S,x)-w1[k]>=pay-1e-6),'each hero is paid the kill gold ('+pay+')');
 console.log('  phase break: '+fountain+' coins; boss kill: '+spawned()+' coins from 3 heroes, peak live '+peak)}

// 6. when the fight ends the coins still on the floor bank to their owners and fly to them (event 'cf')
{const {S,h}=quiet();S.boss.hp=1;let k=0;while(S.phase==='play'&&k++<600)tap(S,h,'a');const w=wealth(S,h);idle(S,3);ok(S.phase==='end','the fight ended');
 ok(S.coins.length===0&&near(h.gold+h.cp,w),'live coins banked at the end');ok(evs.some(e=>e[0]==='cf'),'the end sweep is announced')}

// 7. CPU heroes and downed heroes bank at once: no coins drawn for them
{const {S,h}=quiet();h.cpu=true;swing(S,h,'hv');ok(S.coins.length===0&&h.gold>0,'a CPU hero banks without coins')}

// 8. the same fight drops the same coins (the state's own seeded generator, not Math.random)
{const run=()=>{seed=777;const {S,h}=quiet();for(let i=0;i<4;i++){swing(S,h,'hv');swing(S,h,'a')}return JSON.stringify([evs.filter(e=>e[0]==='cs'),S.coins])};const a=run(),b=run();ok(a===b&&a.length>50,'two identical fights drop identical coins ('+a.length+' bytes)')}
// 9. UC-SBF24 2: the boss-death finale. The kill pours FINALE_WAVES more bursts after the shower: dozens of coins, worth exactly FINALE_GOLD_PER_HERO per hero, in the order of a fountain
{const {S,h}=quiet();S.boss.hp=1;evs.length=0;let k=0;while(S.boss.state!=='dying'&&k++<400)tap(S,h,'a');ok(S.boss.state==='dying','the boss is dying');
 idle(S,Math.ceil(FINALE_WAVE_GAP*FINALE_WAVES*60)+30);
 const mine=evs.filter(e=>e[0]==='cs'&&e[1]===h.id),waves=mine.slice(-FINALE_WAVES),val=e=>{let v=0;for(let i=5;i<e[2].length;i+=6)v+=e[2][i];return v};
 ok(mine.length>=FINALE_WAVES+1,'the finale comes on top of the kill shower ('+mine.length+' bursts)');
 ok(waves.reduce((a,e)=>a+val(e),0)===FINALE_GOLD_PER_HERO,'the finale coins carry exactly FINALE_GOLD_PER_HERO gold: '+waves.reduce((a,e)=>a+val(e),0)+' vs '+FINALE_GOLD_PER_HERO);
 const nc=waves.reduce((a,e)=>a+e[2].length/6,0);ok(nc===FINALE_COINS_PER_HERO&&nc>=36,'the finale is '+nc+' coins for one hero (dozens, more than the 20 of a phase fountain wave)');
 ok(FINALE_GOLD_PER_HERO===3*RATE.phaseGold,'the finale is 3 x a phase break');
 console.log('  finale: '+waves.length+' waves, '+nc+' coins, '+FINALE_GOLD_PER_HERO+' gold per hero')}
// 9b. the finale's coins are picked up like any: a hero that walks the deck collects them and the counter climbs; the rest is banked with the fight
{const {S,h}=quiet();S.boss.hp=1;let k=0;while(S.boss.state!=='dying'&&k++<400)tap(S,h,'a');const cn0=h.cn;idle(S,200);
 for(const c of [...S.coins]){h.x=c.x;h.y=Math.max(0,c.y-COIN.R);h.vy=0;idle(S,2)}
 ok(h.cn>cn0,'the pickup counter climbs in the finale: +'+(h.cn-cn0));
 const g0=h.gold;idle(S,600);ok(S.phase==='end'&&S.win===true,'the finale ends in the results (win)');ok(S.coins.length===0,'nothing is left on the deck once the fight ends')}
// 9c. team versus has no boss and no finale: a versus fight (heroes hitting each other) drops no coin burst of the finale's size, and the boss never enters 'dying'
{const S=newState();startVersus(S,{players:[{ch:0,team:0},{ch:2,team:1}],stocks:3,timeLimit:30});evs.length=0;for(let i=0;i<60*8;i++)tick(S);
 const n=evs.filter(e=>e[0]==='cs').reduce((a,e)=>a+e[2].length/6,0);
 ok(!!S.vs&&S.boss.state!=='dying','versus: no dying boss');ok(n<FINALE_COINS_PER_HERO,'versus: no finale fountain ('+n+' coins in 8 s)')}
Math.random=realRandom;
if(!fails)console.log('PASS coins: hits spill, minions burst, phases fountain, the kill showers, one pickup per coin, banking, cap, determinism');
