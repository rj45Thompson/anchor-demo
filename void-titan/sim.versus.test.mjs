// TEAM VERSUS (versus.js): the hero-vs-hero platform-fighter mode. Each check drives the real sim; the numbers asserted are the tuning in versus.js VS.
import {ROSTER,newState,addHero,step,snapshot,cpuInput,MAX_VS,WORLD_SPEED} from './sim.js';
import {startVersus,VS,launch,vsResults,vsAward,pctColor,TEAMS} from './versus.js';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL versus:',m)}};
const DT=1/60,ID=n=>ROSTER.findIndex(r=>r.n===n);
const realRandom=Math.random,seeded=k=>{let s=k>>>0;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}};
const press=(h,k)=>({[h.id]:{pc:{...h.pc,[k]:(h.pc[k]||0)+1}}});
const run=(S,n,inp={})=>{for(let i=0;i<n;i++)step(S,DT,inp)};
function duel(o={}){const S=newState();const [a,b]=startVersus(S,{players:[{ch:ID(o.a||'Aegis'),team:0},{ch:ID(o.b||'Blade'),team:o.same?0:1},...(o.same?[{ch:ID('Frost'),team:1}]:[])],stocks:3,stage:'champion',ff:!!o.ff});
 for(const h of S.heroes)h.inv=0;a.x=-1;a.face=1;b.x=0;b.face=-1;S.fx.length=0;return {S,a,b}}

// ---- the knockback curve: base + scale x percent x move weight ----
{const L=[0,50,100,150,200].map(p=>launch(p,2,1).speed);ok(L.every((v,i)=>i===0||v>L[i-1]),'launch speed grows with percent');
 ok(Math.abs(launch(0,0,1).speed-VS.kbBase)<1e-9,'at 0 % the launch is the base');
 ok(Math.abs(launch(100,2,1).speed-(VS.kbBase+VS.kbScale*100*VS.wt[2]))<1e-9,'launch = base + scale x percent x weight');
 ok(launch(100,0,1).speed<launch(100,1,1).speed&&launch(100,1,1).speed<launch(100,2,1).speed,'a heavier move launches farther at the same percent');
 ok(launch(100,2,-1).vx<0&&launch(100,2,1).vx>0&&launch(100,2,1).vy>0,'the launch goes away from the hitter and up')}
// measured through the sim: a heavy at 0 / 50 / 100 / 150 % flies farther each time, and at ~100 % it leaves the stage
{const far=[];for(const p of [0,50,100,150]){const {S,a,b}=duel();b.pct=p;step(S,DT,press(a,'hv'));let mx=0;for(let i=0;i<600&&!b.gone;i++){step(S,DT,{});mx=Math.max(mx,b.x)}far.push(mx)}
 ok(far.every((v,i)=>i===0||v>far[i-1]),'a heavy flies farther the more percent the foe has ('+far.map(v=>v.toFixed(1))+')');
 ok(far[2]>VS.half,'a heavy at 100 % sends the foe past the stage edge (x '+far[2].toFixed(1)+' > '+VS.half+')');
 ok(far[0]<VS.half-6,'a heavy at 0 % does not (x '+far[0].toFixed(1)+')')}
// the light chain never kills a fresh foe; a heavy at 150 % from mid-stage rings out
// UC-SBF26: the flight is world motion, so the wait is 3 WORLD seconds (it was 300 steps = 3 world s at world speed .6)
{const {S,a,b}=duel();b.pct=150;step(S,DT,press(a,'hv'));run(S,Math.ceil(3/WORLD_SPEED/DT));ok(b.falls===1&&b.stocks===2,'a heavy at 150 % is a ring-out (falls '+b.falls+', stocks '+b.stocks+')')}
{const {S,a,b}=duel();b.pct=20;step(S,DT,press(a,'a'));run(S,300);ok(b.falls===0&&!b.gone,'a light hit at 20 % is no ring-out')}
// a hit raises the percent by damage x pctPer, capped per hit
{const {S,a,b}=duel();step(S,DT,press(a,'a'));run(S,40);ok(b.pct>1&&b.pct<12&&a.dealt>0&&Math.abs(a.dealt-b.pct)<.2,'a light hit adds a few percent ('+b.pct+') and the hitter is credited ('+a.dealt+')')}
// hit-stun and hit-stop: the foe is thrown out of its action and the view is told to hold
{const {S,a,b}=duel();b.act={k:'cast',t:0,dur:.9};step(S,DT,press(a,'hv'));{let i=0;while(b.pct===0&&i++<60)step(S,DT,{})}ok(b.act===null&&b.hurtT>0,'a hit interrupts the foe\'s move and stuns it');ok(S.fx.some(e=>e[0]==='k'),'a hit sends the hit-stop (fx k)')}

// ---- friendly fire: off by default, a toggle ----
{const {S,a,b}=duel({same:true});step(S,DT,press(a,'hv'));run(S,60);ok(b.pct===0&&b.x<1,'friendly fire OFF: a teammate takes no hit')}
{const {S,a,b}=duel({same:true,ff:true});step(S,DT,press(a,'hv'));run(S,60);ok(b.pct>5,'friendly fire ON: a teammate is hit ('+b.pct+')')}
// a team buff reaches the caster's team only (Aegis BASTION would otherwise shield the foe)
{const {S,a,b}=duel();a.mana=99;a.cd=[0,0,0];step(S,DT,press(a,'s2'));run(S,60);ok(!(b.bf.inv>0),'BASTION does not make the opposing team invulnerable')}

// ---- blast zones, stocks, respawn ----
{const {S,a,b}=duel();b.x=VS.blastX+.5;b.pct=88;b.lastHit={id:a.id,t:S.vs.t};step(S,DT,{});
 ok(b.stocks===2&&b.falls===1&&b.gone,'past the side blast zone: a stock is lost and the hero is out of play');ok(a.kos===1,'the hitter is credited with the KO');
 ok(S.fx.some(e=>e[0]==='tx'&&e[1]==='K.O.')&&S.fx.some(e=>e[0]==='b'&&e[8]==="phys.big"),'the ring-out shows a burst and K.O.');
 run(S,Math.ceil(VS.respawnDelay/DT)+2);ok(!b.gone&&b.pct===0&&Math.abs(b.y-VS.padY)<1&&b.spawnT>0&&b.inv>0,'it respawns on the pad with 0 % and invulnerable (y '+b.y.toFixed(1)+')');
 const sn=snapshot(S);ok(sn.vs&&sn.vs.pads.length===1,'the snapshot names the respawn pad');
 b.x=a.x+1;step(S,DT,press(a,'hv'));run(S,20);ok(b.pct===0,'a respawned hero cannot be hit while invulnerable');
 // UC-SBF26: + 0.1 WORLD s of fall, gravity is world time (at world .6 the 20 steps above gave .2 world s; at .48 they give .16 and the drop was .38 < .5)
 run(S,Math.ceil(VS.padTime/DT)+Math.ceil(.1/WORLD_SPEED/DT));ok(b.spawnT<=0&&b.y<VS.padY-.5,'the pad lets go after '+VS.padTime+' s and the hero falls to the stage')}
{const {S,a,b}=duel();b.y=VS.blastTop+1;step(S,DT,{});ok(b.stocks===2,'past the top blast zone costs a stock too');b.gone=false;b.goneT=0}
{const {S,a,b}=duel();b.y=VS.blastBot-1;b.x=3;step(S,DT,{});ok(b.stocks===2,'falling past the bottom costs a stock');ok(a.kos===0,'a self-destruct credits nobody')}
// a fall long after the last hit is not a KO
{const {S,a,b}=duel();b.lastHit={id:a.id,t:-99};b.x=VS.blastX+1;step(S,DT,{});ok(a.kos===0,'a hit older than the kill window is not credited')}

// ---- the win: last team with stocks; results; the time limit ----
{const S=newState();const hs=startVersus(S,{players:[{ch:0,team:0},{ch:1,team:0},{ch:2,team:1},{ch:3,team:1}],stocks:1,stage:'knight'});for(const h of hs)h.inv=0;
 hs[2].x=VS.blastX+1;step(S,DT,{});ok(S.phase==='play','one of two on a team out: the match goes on');hs[3].x=-VS.blastX-1;step(S,DT,{});
 ok(S.phase==='end'&&S.vs.winner===0&&S.win===true,'the last team with stocks wins (RED)');const R=vsResults(S);ok(R.length===4&&R.every(r=>'kos' in r&&'falls' in r&&'dealt' in r),'results list KOs, falls and damage dealt per player');
 ok(R.filter(r=>r.won).length===2,'both RED players are marked winners');const A=vsAward(R[0],90),B=vsAward(R[2],90);ok(A.xp>B.xp&&A.coins>B.coins&&B.coins>0,'XP (fightXp) and coins: a win pays more than a loss ('+A.xp+'/'+A.coins+' vs '+B.xp+'/'+B.coins+')')}
{const S=newState();const hs=startVersus(S,{players:[{ch:0,team:0},{ch:2,team:1}],stocks:3,timeLimit:30});for(const h of hs)h.inv=0;hs[1].stocks=2;run(S,30*60+5);ok(S.phase==='end'&&S.vs.winner===0&&S.vs.byTime,'time limit: the team with most stocks wins')}
{const S=newState();startVersus(S,{players:[{ch:0,team:0},{ch:2,team:1}],stocks:3,timeLimit:5});run(S,5*60+5);ok(S.phase==='end'&&S.vs.winner===-1,'time limit with equal stocks and no damage is a draw')}

// ---- setup rules refuse bad setups (no silent repair) ----
for(const [name,cfg] of [['one player',{players:[{ch:0,team:0}]}],['one team only',{players:[{ch:0,team:0},{ch:1,team:0}]}],['no team',{players:[{ch:0},{ch:1,team:1}]}],['nine players',{players:Array.from({length:9},(_,i)=>({ch:i,team:i%2}))}],['bad stage',{players:[{ch:0,team:0},{ch:1,team:1}],stage:'nowhere'}]]){
 let err=null;try{startVersus(newState(),cfg)}catch(e){err=e}ok(err,'setup refused: '+name)}
{const S=newState();const hs=startVersus(S,{players:Array.from({length:MAX_VS},(_,i)=>({ch:i,team:i%2,cpu:true})),stocks:2});ok(hs.length===8&&S.heroes.length===8,'eight heroes fit a versus match');
 const xs=hs.map(h=>h.x);ok(new Set(xs.map(x=>x.toFixed(1))).size>=6,'eight heroes start at different spots')}
// boss mode is untouched
{const S=newState();addHero(S,{ch:0});ok(!S.vs&&!('vs' in snapshot(S)),'a boss fight has no versus state')}

// ---- ranged and supers ----
{const {S,a,b}=duel({a:'Frost',b:'Blade'});a.x=-6;b.x=0;a.face=1;step(S,DT,press(a,'a'));run(S,60);ok(b.pct>3,'a ranged shot flies straight and hits the foe ('+b.pct+')');
 const T=duel({a:'Frost',b:'Blade'});T.a.x=-6;T.b.x=11;T.a.face=1;step(T.S,DT,press(T.a,'a'));run(T.S,60);ok(T.b.pct===0,'a shot out of range misses')}
{const {S,a,b}=duel({a:'Storm',b:'Blade'});a.x=-3;b.x=2;a.mana=99;a.cd=[0,0,0];step(S,DT,press(a,'s1'));run(S,90);ok(b.pct>10,'a special that used to aim at the boss homes on the foe ('+b.pct+')')}

// ---- the CPU fighters: a seeded 4-CPU match is deterministic and reaches a winner ----
function cpuMatch(seed,stocks=2,limit=240){seeded(seed);const S=newState();startVersus(S,{players:[{ch:ID('Aegis'),team:0,cpu:true},{ch:ID('Frost'),team:0,cpu:true},{ch:ID('Blade'),team:1,cpu:true},{ch:ID('Ember'),team:1,cpu:true}],stocks,stage:'champion'});
 let n=0;const log=[];while(S.phase==='play'&&n<limit*60){const inp={};for(const h of S.heroes)if(h.cpu)inp[h.id]=cpuInput(S,h,DT);step(S,DT,inp);S.fx.length=0;n++;if(n%600===0)log.push(S.heroes.map(h=>h.x.toFixed(2)+','+h.pct).join(';'))}
 Math.random=realRandom;return {S,n,log,out:JSON.stringify({w:S.vs.winner,t:S.vs.t,ko:S.vs.ko,h:S.heroes.map(h=>[h.x,h.y,h.pct,h.stocks,h.kos,h.falls,h.dealt])})}}
{const A=cpuMatch(7),B=cpuMatch(7);ok(A.S.phase==='end'&&A.S.vs.winner!==null,'a 4-CPU match runs to a winner ('+(A.n/60).toFixed(0)+' s, winner '+A.S.vs.winner+')');
 ok(A.out===B.out&&A.log.join('|')===B.log.join('|'),'the same seed gives an identical match twice (replay determinism)');
 const C=cpuMatch(8);ok(C.out!==A.out,'a different seed gives a different match');
 const falls=A.S.heroes.reduce((s,h)=>s+h.falls,0),kos=A.S.heroes.reduce((s,h)=>s+h.kos,0);ok(falls>=2&&kos>=1,'the CPUs actually fight: '+falls+' falls, '+kos+' KOs');
 // recovery: across a few seeds the CPUs get back to the stage after a launch at least sometimes (self-destructs are fewer than falls)
 let self=0,all=0;for(const sd of [1,2,3]){const M=cpuMatch(sd);for(const k of M.S.vs.ko){all++;if(k.by==null)self++}}ok(all>0&&self<all,'CPU falls are mostly KOs by a foe, not self-destructs ('+self+' of '+all+')')}

// ---- small things ----
ok(pctColor(0)==='#ffffff'&&pctColor(180)!==pctColor(60)&&pctColor(60)!==pctColor(0),'the percent colour heats with damage');
ok(TEAMS.length===2&&TEAMS[0].n==='RED'&&TEAMS[1].n==='BLUE','two teams, RED and BLUE');
if(!fails)console.log('PASS versus: knockback curve, ring-outs, stocks, friendly fire, win/time limit, results, CPU determinism');
