// Headless checks for the fight: every hero's every ability runs, and CPU teams of 1-5 can win and lose.
import {ROSTER,BOSSES,newState,addHero,removeHero,restart,step,snapshot,cpuInput,pickBoss,toSelect,bossOpen} from './sim.js';
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL',m)}};
const DT=1/60;
const go=(S,id='vharaxis')=>{ok(pickBoss(S,id),'pick '+id);return S};
function run(S,sec,extra){for(let i=0;i<sec*60&&S.phase==='play';i++){const inp={};for(const h of S.heroes)inp[h.id]=extra&&extra(h)||cpuInput(S,h,DT);step(S,DT,inp);S.fx.length=0}}
// 1. every ability of every hero fires, and the snapshot stays JSON-safe
// the boss skips its intro and is kept from starting attacks here (2026-12-10; the intro's end would set its next attack): since the Grab (UC-SBF13) it could hold the caster, whose presses are then used up,
// and the check failed about 1 run in 12 with "<hero> <ability> did not go on cooldown". This block is about abilities firing; the Grab has its own tests.
for(let c=0;c<ROSTER.length;c++){const S=newState({pace:1});const h=addHero(S,{ch:c});addHero(S,{ch:(c+1)%ROSTER.length});go(S);Object.assign(S.boss,{state:'idle',st:0,rise:S.boss.rest,next:99,supT:99});
 run(S,4);if(S.boss.state!=='idle')ok(false,'the boss attacked during the ability check: '+S.boss.state);const hp0=S.boss.hp;
 for(let s=0;s<3;s++){h.cd[s]=0;h.act=null;h.sup=null;h.down=false;h.hp=100;h.inv=99;h.bf={};h.mana=h.mm;const pc={...(h.pc)};pc['s'+s]=(pc['s'+s]||0)+1;
  let err=null;try{step(S,DT,{[h.id]:{pc}});for(let i=0;i<240;i++)step(S,DT,{[h.id]:{pc}});S.fx.length=0}catch(e){err=e}
  ok(!err,`${ROSTER[c].n} ${ROSTER[c].ab[s].n} threw ${err&&err.stack}`);ok(h.cd[s]>0||ROSTER[c].ab[s].cd<4.1,`${ROSTER[c].n} ${ROSTER[c].ab[s].n} did not go on cooldown`)}
 const js=JSON.stringify(snapshot(S));ok(js.length<60000,'snapshot size '+js.length);
 if(c===0||c===ROSTER.length-1)console.log('snapshot bytes with 2 heroes',js.length)}
// 2. cooldowns refuse an early second press
{const S=newState({pace:1});const h=addHero(S,{ch:9});go(S);run(S,4,()=>({}));h.cd=[0,0,0];h.act=null;const b0=h.pc.s0||0;step(S,DT,{[h.id]:{pc:{s0:b0+1}}});const cd=h.cd[0];ok(cd>3.9,'first press fired');step(S,DT,{[h.id]:{pc:{s0:b0+2}}});ok(h.cd[0]<cd&&h.cd[0]>cd-.1,'cooldown restarted early')}
// 2b. UC-SBF7: Sketch's Erase clears boss shots, Redraw revives the downed
{const S=newState({pace:1});const sk=addHero(S,{ch:ROSTER.findIndex(r=>r.n==='Sketch')}),o=addHero(S,{ch:0});go(S);run(S,5,()=>({}));
 S.projs.push({team:'boss',k:'shard',x:0,y:5,z:0,vx:0,vy:-1,t:0});sk.cd=[0,0,0];sk.act=null;sk.sup=null;sk.mana=sk.mm;
 step(S,DT,{[sk.id]:{pc:{s1:(sk.pc.s1||0)+1}}});ok(S.projs.filter(p=>p.team==='boss').length===0,'Erase left boss shots');
 o.down=true;o.hp=0;o.downT=99;sk.cd=[0,0,0];sk.act=null;sk.mana=sk.mm;step(S,DT,{[sk.id]:{pc:{s2:(sk.pc.s2||0)+1}}});ok(!o.down&&o.hp>0,'Redraw did not revive');console.log('PASS Sketch erase + redraw')}
// 3. CPU teams: time to win, deaths
const res=[];
for(const n of [1,2,3,5]){const times=[];let wins=0;for(let k=0;k<4;k++){const S=newState({pace:1});const used=new Set();for(let i=0;i<n;i++){let c;do c=Math.floor(Math.random()*ROSTER.length);while(used.has(c));used.add(c);addHero(S,{ch:c,cpu:true})}go(S);
  let err=null;try{run(S,600)}catch(e){err=e}ok(!err,'cpu fight threw '+(err&&err.stack));if(S.win)wins++;times.push(Math.round(S.elapsed))}
 res.push(`${n} CPU heroes: ${wins}/4 wins, seconds ${times.join(',')}`)}
console.log(res.join('\n'));
// 4. drop-in mid fight raises boss HP; leaving removes the hero
{const S=newState({pace:1});addHero(S,{ch:0});go(S);run(S,10);const m0=S.boss.max,h0=S.boss.hp;const j=addHero(S,{ch:5});ok(S.boss.max===m0+S.boss.per&&S.boss.hp===h0+S.boss.per&&S.boss.per>0,'join scaling');removeHero(S,j.id);ok(S.heroes.length===1,'remove');
 for(let i=0;i<4;i++)addHero(S,{ch:i+1});ok(S.heroes.length===5,'five');ok(addHero(S,{ch:9})===null,'sixth refused')}
// 5. restart keeps the team and their ids
{const S=newState({pace:1});const a=addHero(S,{ch:3}),b=addHero(S,{ch:4});go(S);S.phase='end';restart(S);ok(S.heroes.map(h=>h.id).join()===[a.id,b.id].join()&&S.phase==='select','back to boss select')}
// 6. reactions: fire on chill shatters
{const S=newState({pace:1});const h=addHero(S,{ch:3});go(S);S.boss.state='idle';S.boss.rise=-5;S.boss.fz.chill=3;const hp=S.boss.hp;h.cd[0]=0;step(S,DT,{[h.id]:{pc:{s0:1}}});for(let i=0;i<60;i++)step(S,DT,{[h.id]:{pc:{s0:1}}});ok(hp-S.boss.hp>=200,'shatter dealt '+(hp-S.boss.hp))}
// 7. the run: the mega boss is locked until the other five fall; beating it completes the run and resets
{const S=newState({pace:1});addHero(S,{ch:0});ok(!bossOpen(S,'colossus'),'mega locked at start');
 for(const b of BOSSES.filter(b=>!b.mega)){ok(pickBoss(S,b.id),'pick '+b.id);S.boss.hp=1;S.boss.state='idle';
  const h=S.heroes[0];h.x=0;h.act=null;for(let i=0;i<400&&S.phase==='play';i++)step(S,DT,{[h.id]:{a:1,pc:{}}});ok(S.phase==='end'&&S.win,b.id+' beaten');
  ok(!pickBoss(S,b.id),'cannot pick during end');toSelect(S);ok(!bossOpen(S,b.id),b.id+' stays beaten')}
 ok(bossOpen(S,'colossus'),'mega opens after five');ok(pickBoss(S,'colossus'),'pick mega');S.boss.hp=1;S.boss.state='idle';const h=S.heroes[0];h.x=0;
 for(let i=0;i<400&&S.phase==='play';i++)step(S,DT,{[h.id]:{a:1,pc:{}}});ok(S.complete,'run complete');toSelect(S);ok(S.done.length===0&&!bossOpen(S,'colossus'),'run resets')}
// 8. a weak boss has fewer attacks: the champion never uses starfall or supers
{const S=newState({pace:1});addHero(S,{ch:4,cpu:true});addHero(S,{ch:5,cpu:true});go(S,'champion');const seen=new Set();for(let i=0;i<60*90&&S.phase==='play';i++){const inp={};for(const h of S.heroes)inp[h.id]=cpuInput(S,h,DT);step(S,DT,inp);seen.add(S.boss.state);S.fx.length=0}
 ok(!seen.has('starfall')&&!seen.has('nova')&&!seen.has('blackhole'),'champion attacks '+[...seen].join(','))}
// UC-SBF6: six heroes start locked, the rest are open
{const {ROSTER}=await import('./sim.js');const L=ROSTER.filter(r=>r.lock).map(r=>r.n);
 if(L.join()!=='Echo,Tempo,Star,Kage,Valor,Rage')throw new Error('locked heroes wrong: '+L);console.log('PASS locked heroes',L.join(' '))}
// UC-SBF8: every boss has two signature attacks of its own, each with a tell and a counter
{const {BOSS_ATTACKS,forceAttack,ARENA}=await import('./sim.js');const f0=fails;
 const sigs=Object.entries(BOSS_ATTACKS).filter(([,a])=>a.sig);ok(sigs.length>=12,'want 12 signature attacks, got '+sigs.length);
 // a. no boss can pick another boss's signature attack
 for(const B of BOSSES){const mine=sigs.filter(([,a])=>a.sig===B.id).map(([k])=>k);ok(mine.length>=2,B.id+' has '+mine.length+' signature attacks');
  for(const k of mine)ok(B.atk.includes(k),B.id+' does not list its own '+k);
  for(const k of [...B.atk,...B.sups]){ok(BOSS_ATTACKS[k],B.id+' knows an attack that does not exist: '+k);const s=BOSS_ATTACKS[k]&&BOSS_ATTACKS[k].sig;ok(!s||s===B.id,B.id+' can pick '+s+"'s "+k)}}
 const arena=(bid,heroes)=>{const S=newState({pace:1});for(const [ch] of heroes)addHero(S,{ch});if(BOSSES.find(b=>b.id===bid).mega)S.done=BOSSES.filter(b=>!b.mega).map(b=>b.id);ok(pickBoss(S,bid),'pick '+bid);
  Object.assign(S.boss,{state:'idle',st:0,rise:S.boss.rest,next:99,supT:99});heroes.forEach(([,x],i)=>Object.assign(S.heroes[i],{x,inv:0}));return S};
 const hold=S=>{if(S.boss.state==='idle'){S.boss.next=99;S.boss.supT=99}};
 const stepFor=(S,sec,inp=()=>({}))=>{for(let i=0;i<sec*60&&S.phase==='play';i++){const I={};for(const h of S.heroes)I[h.id]=inp(h,i,S);step(S,DT,I);hold(S);S.fx.length=0}};
 const lost=h=>h.maxHp-h.hp;
 // b. every signature attack, forced, in phase 1 and phase 3, runs 10 s with a CPU team without throwing; the snapshot stays JSON-safe
 for(const [k,a] of sigs)for(const ph of [1,3]){const S=arena(a.sig,[[0,-4],[2,0],[9,4]]);S.boss.phase=ph;let err=null;
  try{ok(forceAttack(S,k),'force '+k);for(let i=0;i<600&&S.phase==='play';i++){const I={};for(const h of S.heroes){h.inv=Math.max(h.inv,0);I[h.id]=cpuInput(S,h,DT)}step(S,DT,I);S.fx.length=0}
   const js=JSON.stringify(snapshot(S));ok(js.length<60000&&!js.includes('null,null,null'),k+' snapshot '+js.length)}catch(e){err=e}ok(!err,`${a.sig} ${k} phase ${ph} threw ${err&&err.stack}`)}
 // c. a frozen or time-stopped boss does not start, move or land its signature attacks
 for(const [k,a] of sigs)for(const st of ['freeze','tstop']){const S=arena(a.sig,[[0,0],[2,3],[3,9]]);forceAttack(S,k,{px:0});S.boss.fz[st]=3;stepFor(S,2.5);
  ok(S.heroes.every(h=>lost(h)===0)&&!S.projs.some(p=>p.team==='boss')&&S.boss.st<.05,`${k} ran while the boss was ${st} (st ${S.boss.st.toFixed(2)})`)}
 // d. each attack hurts a hero standing in it, and at least one counter per boss works
 const hit=(bid,k,x,opt,sec=6,ch=0,inp)=>{const S=arena(bid,[[ch,x]]);if(opt&&opt.hp)S.boss.hp=Math.round(S.boss.max*opt.hp);forceAttack(S,k,opt||{});stepFor(S,sec,inp);return S};
 const A=(S,m)=>ok(lost(S.heroes[0])>0,m+' did not hurt a hero standing in it'),Z=(S,m)=>ok(lost(S.heroes[0])===0,m+' counter failed: hero lost '+lost(S.heroes[0]));
 A(hit('champion','maceslam',3),'Star Slam');
 {let u=0;Z(hit('champion','maceslam',3,null,5,0,(h,i,S)=>{const near=S.projs.some(p=>p.team==='boss'&&p.k==='wave'&&Math.abs(p.x-h.x)<1.2&&Math.sign(h.x-p.x)===Math.sign(p.vx));if(near&&h.ground)u++;return {r:i<60,pc:{u}}}),'Star Slam (walk out, jump the ring)')}
 A(hit('champion','rally',0,null,10),"Champion's Rally");
 {const S=hit('champion','rally',0,null,10,0,()=>({a:1}));Z(S,"Champion's Rally (swing at the stars)");ok(!S.projs.some(p=>p.ai==='home'),'rally stars left after being swung at')}
 A(hit('knight','lance',0,{hi:0},2.2),'low Lance Charge');
 {let u=0;Z(hit('knight','lance',0,{hi:0},2.2,0,(h,i,S)=>{const b=S.boss;if(b.state==='lance'&&b.lu>b.ltele-.14&&h.ground)u++;return {pc:{u}}}),'low Lance Charge (jump it)')}
 Z(hit('knight','lance',0,{hi:1},2.2),'high Lance Charge (stay on the ground)');
 {let u=0;A(hit('knight','lance',0,{hi:1},2.2,0,(h,i,S)=>{const b=S.boss;if(b.state==='lance'&&b.lu>b.ltele-.14&&h.ground)u++;return {pc:{u}}}),'high Lance Charge (when jumped into)')}
 {const S=hit('knight','shieldwall',3,null,2.5,2,()=>({a:1}));A(S,'Shield Wall (reflected shots)')}
 {const S=arena('knight',[[0,0],[1,1]]);forceAttack(S,'shieldwall');let broke=false;for(let i=0;i<180&&!broke;i++){step(S,DT,{[S.heroes[0].id]:{a:1},[S.heroes[1].id]:{a:1}});S.fx.length=0;broke=S.boss.state==='stag'}ok(broke,'melee did not break the Shield Wall')}
 A(hit('seraph','halo',4),'Halo Rings');
 {let u=0;Z(hit('seraph','halo',4,null,6,0,(h,i,S)=>{const near=S.projs.some(p=>p.ai==='hoop'&&Math.abs(p.x-h.x)<1.1&&Math.sign(h.x-p.x)===Math.sign(p.vx));if(near&&(h.ground||(h.jumps===1&&h.vy<0&&h.y<1.2)))u++;return {pc:{u}}}),'Halo Rings (jump through)')}   // UC-SBF26 4: a jump (1.27 world s) now outlasts the .9 s between hoops, so the player double-jumps when still landing as the next one comes
 A(hit('seraph','feathers',-ARENA+22/8*3.5,{safe:[0,7]}),'Judgement Feathers (marked lane)');
 Z(hit('seraph','feathers',-ARENA+22/8*.5,{safe:[0,7]}),'Judgement Feathers (safe lane)');
 A(hit('sovereign','gravwell',2,{px:-7}),'Gravity Well');
 Z(hit('sovereign','gravwell',2,{px:-7},5,0,()=>({r:1})),'Gravity Well (walk against the pull)');
 A(hit('sovereign','clones',-6,null,4),'Void Clones');
 {let u=0;const S=hit('sovereign','clones',-6,null,1.5,0,(h,i)=>{if(i===20)u++;return {pc:{u}}});ok(S.projs.filter(p=>p.ai==='clone').length===1,'jumping into a Void Clone did not pop it')}
 {const S=hit('vharaxis','devour',0,{hp:.5},4.5);A(S,'Devour');ok(S.boss.hp>Math.round(S.boss.max*.5),'Devour did not heal the boss')}
 {const mel=ROSTER.map((r,i)=>r.melee&&!r.lock?i:-1).filter(i=>i>=0).slice(0,5);const S=arena('vharaxis',mel.map((c,i)=>[c,(i-2)*.8]));S.boss.hp=Math.round(S.boss.max*.9);forceAttack(S,'devour');
  let broke=false;for(let i=0;i<300&&!broke;i++){const I={};for(const h of S.heroes)I[h.id]={a:1};step(S,DT,I);S.fx.length=0;broke=S.boss.state==='stag'}ok(broke,'five heroes hitting did not break Devour')}
 A(hit('vharaxis','meteors',0,null,6),'Meteor Swarm');
 A(hit('colossus','collapse',9,null,5),'Collapse');
 Z(hit('colossus','collapse',0,null,5),'Collapse (stand in the middle)');
 A(hit('colossus','horizon',4,null,5),'Event Horizon');
 {let u=0;Z(hit('colossus','horizon',8,null,5,0,(h,i,S)=>{const near=S.projs.some(p=>p.team==='boss'&&p.k==='wave'&&Math.abs(p.x-h.x)<2&&Math.sign(h.x-p.x)===Math.sign(p.vx));if(near&&h.ground)u++;return {r:1,pc:{u}}}),'Event Horizon (walk out, jump the rings)')}
 // e. scaling: a stronger phase throws more; a 4-5 star boss chains its two signatures back to back
 {const count=(ph)=>{const S=arena('champion',[[0,9]]);S.heroes[0].inv=99;S.boss.phase=ph;forceAttack(S,'maceslam');let n=0;for(let i=0;i<180;i++){step(S,DT,{});S.fx.length=0;n=Math.max(n,S.projs.filter(p=>p.k==='wave').length)}return n};
  ok(count(3)>count(1),'Star Slam does not scale with phase')}
 // seeded (final pass 2026-12-10): unseeded, a 150 s window left about 1 run in 20 with no chain (measured: 5 of 80), a test that
 // failed by luck. Each boss now runs under three fixed seeds and EVERY seed must chain, so the check is deterministic and asks more than before.
 const realRandom=Math.random,seeded=k=>{let s=k>>>0;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}};
 for(const seed of [13,22,34])for(const bid of ["champion","knight","vharaxis","colossus"]){seeded(seed*101+bid.length);const S=arena(bid,[[0,-3],[2,3]]);for(const h of S.heroes)h.cpu=true;S.boss.next=1;S.boss.phase=3;const seq=[]; /* rj-chain-2: cpuInput drives them, so they are CPU allies (no heavy strings) */let prev='idle';
  for(let i=0;i<60*150&&S.phase==='play';i++){const I={};for(const h of S.heroes){h.inv=9;h.hp=h.maxHp;I[h.id]=cpuInput(S,h,DT)}step(S,DT,I);S.fx.length=0;S.boss.hp=Math.max(S.boss.hp,S.boss.max*.2);
   if(S.boss.state!==prev&&S.boss.state!=='idle'){seq.push(S.boss.state)}prev=S.boss.state}
  const D=BOSSES.find(b=>b.id===bid),allowed=new Set([...D.atk,...D.sups,'stag','dying','intro']);
  ok(seq.every(s=>allowed.has(s)),bid+' used attacks it does not know: '+[...new Set(seq)].join(','));
  ok(seq.some(s=>BOSS_ATTACKS[s]&&BOSS_ATTACKS[s].sig===bid),bid+' never used a signature attack in 150 s');
  let chains=0;for(let i=1;i<seq.length;i++)if(BOSS_ATTACKS[seq[i]]&&BOSS_ATTACKS[seq[i]].sig&&BOSS_ATTACKS[seq[i-1]]&&BOSS_ATTACKS[seq[i-1]].sig&&seq[i]!==seq[i-1])chains++;
  if(D.stars>=4)ok(chains>0,bid+' never chained its signature attacks (seed '+seed+')');
  console.log(`  ${bid} seed ${seed}: ${seq.length} attacks, ${seq.filter(s=>BOSS_ATTACKS[s]&&BOSS_ATTACKS[s].sig).length} signature, ${chains} back-to-back signature pairs`)}
 Math.random=realRandom;
 if(fails===f0)console.log('PASS UC-SBF8 signature attacks: 12 attacks, tells, counters, freeze, scaling')}
// UC-SBF16: the MOBA layer has its own file
{const m=await import('./sim.moba.test.mjs');fails+=m.fails}
// light / medium / heavy, the input buffer and target combos (2026-12-10)
{const m=await import('./sim.lmh.test.mjs');fails+=m.fails}
{const m=await import('./sim.toofar.test.mjs');fails+=m.fails}
{const m=await import('./sim.cpustage.test.mjs');fails+=m.fails}
{const m=await import('./sim.lesson.test.mjs');fails+=m.fails}
{const m=await import('./sim.rookie.test.mjs');fails+=m.fails}
// coins (2026-12-10)
{const m=await import('./sim.coins.test.mjs');fails+=m.fails}
// clear-view: events carry the acting hero
{const m=await import('./sim.whotag.test.mjs');fails+=m.fails}
// inline-comment-gate (2026-12-10)
{const m=await import('./lint.test.mjs');fails+=m.fails}
{const m=await import('./camera.test.mjs');fails+=m.fails}   // UC-SBF27: the dynamic camera's framing maths
{const m=await import('./sim.crit.test.mjs');fails+=m.fails}   // UC-SBF28: critical hits
{const m=await import('./sim.facemiss.test.mjs');fails+=m.fails}   // UC-FACING-MISS: a swing facing away from the boss misses
// minions (2026-12-10)
{const m=await import('./sim.mobs.test.mjs');fails+=m.fails}
{const m=await import('./feel.test.mjs');fails+=m.fails}   // h-feel2: floor marks match the attacks, flail sizing
// counter-hit: a heavy into a wind-up (2026-12-10)
{const m=await import('./sim.counter.test.mjs');fails+=m.fails}
// teamwork: DUO STRIKE, JUGGLE, TEAM REVIVE, mid-fight joiners (2026-12-10)
{const m=await import('./sim.team.test.mjs');fails+=m.fails}
{const m=await import('./sim.tells.test.mjs');fails+=m.fails}   // aaa-banner-lanes: boss tells are tagged, callouts are not
// learn.js: frame data, move list, tutorial order (the training room and the hints change no sim rule)
{const m=await import('./learn.test.mjs');fails+=m.fails}
// player levels (2026-12-10)
{const m=await import('./progress.test.mjs');fails+=m.fails}
// platform-fighter stages (2026-12-10) have their own file
{const m=await import('./sim.plats.test.mjs');fails+=m.fails}
// TEAM VERSUS (2026-12-10): the hero-vs-hero platform-fighter mode (versus.js)
{const m=await import('./sim.versus.test.mjs');fails+=m.fails}
{const m=await import('./server/room_versus.test.mjs');fails+=m.fails}
// UC-SBF13: the body attacks (hand slams, Grab) have their own file
{const m=await import('./sim.body.test.mjs');fails+=m.fails}
{const m=await import('./sim.saw.test.mjs');fails+=m.fails}
{const m=await import('./sim.sigrate.test.mjs');fails+=m.fails}   // colossus-sig-rate
// the lobby hub's server rules (server/lobby.js: shards, parties, matchmaking) and the Lobby Durable Object's message path
{const m=await import('./server/lobby.test.mjs');fails+=m.fails}
{const m=await import('./lobby.test.mjs');fails+=m.fails}
{const m=await import('./hub.test.mjs');fails+=m.fails}
{const m=await import('./standfloor.test.mjs');fails+=m.fails}
{const m=await import('./town.test.mjs');fails+=m.fails}
{const m=await import('./crowd.way.test.mjs');fails+=m.fails}
{const m=await import('./presscarry.test.mjs');fails+=m.fails}
{const m=await import('./matchshop.test.mjs');fails+=m.fails}
{const m=await import('./lostlink.test.mjs');fails+=m.fails}
{const m=await import('./rejoin.test.mjs');fails+=m.fails}
{const m=await import('./endlist.test.mjs');fails+=m.fails}   // review 1228 live run: the end screen's buttons were swallowed by the shop hint   // review 1228: one try to rejoin   // review 1228: dropped town link   // review 1228: match found in the Armory   // review 1228: a select-screen press is not a new press   // review 1228: walkers go round   // review 1228: posts, furniture, buildings   // review 1228: feet on the floor tops   // UC-HUB: the hub's stations and its offline rule
{const m=await import('./gore.test.mjs');fails+=m.fails}   // UC-SBF23: the GORE meter and the windshield wiper
{const m=await import('./limbs.test.mjs');fails+=m.fails}   // UC-SBF25: limbs come off by health threshold
{const m=await import('./bossanim.test.mjs');fails+=m.fails}   // UC-SBF29: the boss's wind-up ends when the sim strikes   // UC-SBF23: the GORE meter and the windshield wiper
// save.js: migrate from each old key, wallet, newer-wins between tabs, export/import, bad codes, blocked storage
{const m=await import('./save.test.mjs');fails+=m.fails}
{const m=await import('./ragdoll.test.mjs');fails+=m.fails}   // UC-SBF31: the minion ragdoll and the sim's 'mh' hit report
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0)
