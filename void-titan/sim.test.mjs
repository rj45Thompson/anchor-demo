// Headless checks for the fight: every hero's every ability runs, and CPU teams of 1-5 can win and lose.
import {ROSTER,BOSSES,newState,addHero,removeHero,restart,step,snapshot,cpuInput,pickBoss,toSelect,bossOpen} from './sim.js';
let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL',m)}};
const DT=1/60;
const go=(S,id='vharaxis')=>{ok(pickBoss(S,id),'pick '+id);return S};
function run(S,sec,extra){for(let i=0;i<sec*60&&S.phase==='play';i++){const inp={};for(const h of S.heroes)inp[h.id]=extra&&extra(h)||cpuInput(S,h,DT);step(S,DT,inp);S.fx.length=0}}
// 1. every ability of every hero fires, and the snapshot stays JSON-safe
for(let c=0;c<ROSTER.length;c++){const S=newState();const h=addHero(S,{ch:c});addHero(S,{ch:(c+1)%20});go(S);
 run(S,4);const hp0=S.boss.hp;
 for(let s=0;s<3;s++){h.cd[s]=0;h.act=null;h.sup=null;h.down=false;h.hp=100;h.inv=99;h.bf={};const pc={...(h.pc)};pc['s'+s]=(pc['s'+s]||0)+1;
  let err=null;try{step(S,DT,{[h.id]:{pc}});for(let i=0;i<240;i++)step(S,DT,{[h.id]:{pc}});S.fx.length=0}catch(e){err=e}
  ok(!err,`${ROSTER[c].n} ${ROSTER[c].ab[s].n} threw ${err&&err.stack}`);ok(h.cd[s]>0||ROSTER[c].ab[s].cd<4.1,`${ROSTER[c].n} ${ROSTER[c].ab[s].n} did not go on cooldown`)}
 const js=JSON.stringify(snapshot(S));ok(js.length<60000,'snapshot size '+js.length);
 if(c===0||c===19)console.log('snapshot bytes with 2 heroes',js.length)}
// 2. cooldowns refuse an early second press
{const S=newState();const h=addHero(S,{ch:9});go(S);run(S,4,()=>({}));h.cd=[0,0,0];h.act=null;const b0=h.pc.s0||0;step(S,DT,{[h.id]:{pc:{s0:b0+1}}});const cd=h.cd[0];ok(cd>3.9,'first press fired');step(S,DT,{[h.id]:{pc:{s0:b0+2}}});ok(h.cd[0]<cd&&h.cd[0]>cd-.1,'cooldown restarted early')}
// 3. CPU teams: time to win, deaths
const res=[];
for(const n of [1,2,3,5]){const times=[];let wins=0;for(let k=0;k<4;k++){const S=newState();const used=new Set();for(let i=0;i<n;i++){let c;do c=Math.floor(Math.random()*20);while(used.has(c));used.add(c);addHero(S,{ch:c,cpu:true})}go(S);
  let err=null;try{run(S,600)}catch(e){err=e}ok(!err,'cpu fight threw '+(err&&err.stack));if(S.win)wins++;times.push(Math.round(S.elapsed))}
 res.push(`${n} CPU heroes: ${wins}/4 wins, seconds ${times.join(',')}`)}
console.log(res.join('\n'));
// 4. drop-in mid fight raises boss HP; leaving removes the hero
{const S=newState();addHero(S,{ch:0});go(S);run(S,10);const m0=S.boss.max,h0=S.boss.hp;const j=addHero(S,{ch:5});ok(S.boss.max===m0+S.boss.per&&S.boss.hp===h0+S.boss.per&&S.boss.per>0,'join scaling');removeHero(S,j.id);ok(S.heroes.length===1,'remove');
 for(let i=0;i<4;i++)addHero(S,{ch:i+1});ok(S.heroes.length===5,'five');ok(addHero(S,{ch:9})===null,'sixth refused')}
// 5. restart keeps the team and their ids
{const S=newState();const a=addHero(S,{ch:3}),b=addHero(S,{ch:4});go(S);S.phase='end';restart(S);ok(S.heroes.map(h=>h.id).join()===[a.id,b.id].join()&&S.phase==='select','back to boss select')}
// 6. reactions: fire on chill shatters
{const S=newState();const h=addHero(S,{ch:3});go(S);S.boss.state='idle';S.boss.rise=-5;S.boss.fz.chill=3;const hp=S.boss.hp;h.cd[0]=0;step(S,DT,{[h.id]:{pc:{s0:1}}});for(let i=0;i<60;i++)step(S,DT,{[h.id]:{pc:{s0:1}}});ok(hp-S.boss.hp>=200,'shatter dealt '+(hp-S.boss.hp))}
// 7. the run: the mega boss is locked until the other five fall; beating it completes the run and resets
{const S=newState();addHero(S,{ch:0});ok(!bossOpen(S,'colossus'),'mega locked at start');
 for(const b of BOSSES.filter(b=>!b.mega)){ok(pickBoss(S,b.id),'pick '+b.id);S.boss.hp=1;S.boss.state='idle';
  const h=S.heroes[0];h.x=0;h.act=null;for(let i=0;i<400&&S.phase==='play';i++)step(S,DT,{[h.id]:{a:1,pc:{}}});ok(S.phase==='end'&&S.win,b.id+' beaten');
  ok(!pickBoss(S,b.id),'cannot pick during end');toSelect(S);ok(!bossOpen(S,b.id),b.id+' stays beaten')}
 ok(bossOpen(S,'colossus'),'mega opens after five');ok(pickBoss(S,'colossus'),'pick mega');S.boss.hp=1;S.boss.state='idle';const h=S.heroes[0];h.x=0;
 for(let i=0;i<400&&S.phase==='play';i++)step(S,DT,{[h.id]:{a:1,pc:{}}});ok(S.complete,'run complete');toSelect(S);ok(S.done.length===0&&!bossOpen(S,'colossus'),'run resets')}
// 8. a weak boss has fewer attacks: the champion never uses starfall or supers
{const S=newState();addHero(S,{ch:4,cpu:true});addHero(S,{ch:5,cpu:true});go(S,'champion');const seen=new Set();for(let i=0;i<60*90&&S.phase==='play';i++){const inp={};for(const h of S.heroes)inp[h.id]=cpuInput(S,h,DT);step(S,DT,inp);seen.add(S.boss.state);S.fx.length=0}
 ok(!seen.has('starfall')&&!seen.has('nova')&&!seen.has('blackhole'),'champion attacks '+[...seen].join(','))}
// UC-SBF6: six heroes start locked, the rest are open
{const {ROSTER}=await import('./sim.js');const L=ROSTER.filter(r=>r.lock).map(r=>r.n);
 if(L.join()!=='Echo,Tempo,Star,Kage,Valor,Rage')throw new Error('locked heroes wrong: '+L);console.log('PASS locked heroes',L.join(' '))}
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0)
