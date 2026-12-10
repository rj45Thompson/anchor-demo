// UC-SBF13: the bosses attack with their bodies. Headless checks of the sim side: the hand slams (Shock, Mace Slam) land where
// the sim says and their rings start there; the Grab (3-5 star bosses) has a tell, holds its victim, is freed by damage on the hand
// (melee under it, shots aimed at it, CPU allies doing both), otherwise throws, and pauses while the boss is frozen or time-stopped.
//   node void-titan/sim.body.test.mjs   (also run at the end of sim.test.mjs)
import {BOSSES,BOSS_ATTACKS,newState,addHero,pickBoss,step,snapshot,cpuInput,forceAttack,toSelect} from './sim.js';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL',m)}};
const DT=1/60,STORM=0,FROST=2,TITAN=7,RAGE=19;
function arena(bid,heroes){const S=newState({pace:1});for(const [ch] of heroes)addHero(S,{ch});
 if(BOSSES.find(b=>b.id===bid).mega)S.done=BOSSES.filter(b=>!b.mega).map(b=>b.id);ok(pickBoss(S,bid),'pick '+bid);
 Object.assign(S.boss,{state:'idle',st:0,rise:S.boss.rest,next:99,supT:99});heroes.forEach(([,x],i)=>Object.assign(S.heroes[i],{x,inv:0}));return S}
const hold=S=>{if(S.boss.state==='idle'){S.boss.next=99;S.boss.supT=99}};
function stepFor(S,sec,inp=()=>({}),each){for(let i=0;i<Math.round(sec*60)&&S.phase==='play';i++){const I={};for(const h of S.heroes)I[h.id]=inp(h,i,S);step(S,DT,I);hold(S);if(each)each(S,i);S.fx.length=0}}
const lost=h=>h.maxHp-h.hp;
const grabbed=S=>S.heroes.find(h=>h.held);
const f0=fails;

// 1. who has it: every 3-5 star boss, no 1-2 star boss; it is a real attack the UI can name
ok(BOSS_ATTACKS.grab&&BOSS_ATTACKS.grab.n==='Grab','Grab is not a named boss attack');
for(const B of BOSSES)ok(B.atk.includes('grab')===(B.stars>=3),`${B.id} (${B.stars} stars) ${B.atk.includes('grab')?'has':'lacks'} the Grab`);

// 2. the tell: a banner, a shadow (bad boss zone) under the target that follows it, the arm reaching - and no damage yet
{const S=arena('seraph',[[STORM,3]]);const h=S.heroes[0];forceAttack(S,'grab',{tid:S.heroes[0].id});let banner=false,zone=null,body=null;
 const I0=()=>({});for(let i=0;i<60;i++){step(S,DT,{[h.id]:I0()});banner=banner||S.fx.some(e=>e[0]==='w'&&e[1]==='GRAB');S.fx.length=0;
  if(i===2){zone=S.zones.find(z=>z.k==='grab'&&z.owner==='boss'&&z.bad);body=snapshot(S).b.body}}
 ok(banner,'Grab shows no GRAB banner');ok(zone&&Math.abs(zone.x-3)<.2,'Grab shows no shadow under its target: '+JSON.stringify(zone));
 ok(body&&body[0]==='grab'&&body[2]===0&&body[1]===1,'the arm is not reaching with the left hand (hero on +x): '+JSON.stringify(body));
 ok(lost(h)===0&&!h.held,'the Grab hurt or held during its tell')}

// 3. caught: a hero who stays in the shadow is held up in the hand and cannot act; the snapshot says so
{const S=arena('sovereign',[[STORM,3]]);const h=S.heroes[0];forceAttack(S,'grab',{tid:S.heroes[0].id});stepFor(S,1.25/S.boss.spd+.2);
 ok(h.held===1,'a hero standing in the shadow was not caught');ok(h.y>1.5&&Math.abs(h.x-S.boss.gx)<.01,`the held hero is not in the hand (x ${h.x} y ${h.y})`);
 const cd0=h.cd.join(),pc={a:5,s0:5,s1:5,s2:5,u:5};stepFor(S,.4,()=>({pc,a:1,r:1}));
 ok(h.held===1&&!h.act&&!h.sup&&h.cd.join()===cd0,'a held hero acted: '+JSON.stringify({act:h.act,cd:h.cd}));
 const sn=snapshot(S);ok(sn.h[0].held===1&&sn.b.body&&sn.b.body[0]==='grab'&&sn.b.body[2]===1,'snapshot lacks held / the holding arm: '+JSON.stringify(sn.b.body));
 ok(JSON.stringify(sn).length<60000,'snapshot too big')}

// 4. counters before it closes: walk out of the shadow, jump over it, or have a shield up
{const S=arena('vharaxis',[[STORM,3]]);const h=S.heroes[0];forceAttack(S,'grab',{tid:S.heroes[0].id});stepFor(S,.6);stepFor(S,1,()=>({r:1}));
 ok(!h.held&&lost(h)===0,'walking out of the shadow did not dodge the Grab')}
{const S=arena('vharaxis',[[STORM,3]]);const h=S.heroes[0];forceAttack(S,'grab',{tid:S.heroes[0].id});const t=1.25/S.boss.spd;let u=0;
 stepFor(S,t+.5,(x,i)=>{if(i===Math.round((t-.4)*60))u++;return {pc:{u}}});
 ok(!h.held&&lost(h)===0,'jumping as it closes did not dodge the Grab')}
{const S=arena('colossus',[[STORM,3]]);const h=S.heroes[0];h.bf.shield=5;forceAttack(S,'grab',{tid:S.heroes[0].id});stepFor(S,1.25/S.boss.spd+.3);
 ok(!h.held,'a shielded hero was caught')}

// 5. freed by damage on the hand: two melee allies under it free the victim before the throw; the boss reels, the victim takes no throw
{const S=arena('seraph',[[STORM,3],[TITAN,5],[RAGE,1.8]]);const v=S.heroes[0];forceAttack(S,'grab',{tid:v.id});let freed=false;
 stepFor(S,1.25/S.boss.spd+.1);const held=v.held===1,hp=v.hp;
 // a player under the hand: step toward it when more than 1.2 away, otherwise swing
 stepFor(S,2.6/S.boss.spd,(h,i,S)=>{if(h===v)return {};const d=S.boss.gx-h.x;return Math.abs(d)>1.2?(d>0?{r:1}:{l:1}):{a:1}},S=>{if(!freed&&!v.held&&S.boss.state==='stag')freed=true});
 ok(held,'melee: the victim was never caught');ok(freed,`melee: allies hitting the hand did not free the victim (hand took ${S.boss.gdmg} of ${S.boss.gneed})`);
 ok(v.hp===hp,'melee: the freed victim was hurt by the hand')}
// ...and a ranged ally's shots fly at the hand from where it stands (they count; they do not go to the boss's body)
{const S=arena('seraph',[[STORM,3],[FROST,-6]]);const v=S.heroes[0],f=S.heroes[1];forceAttack(S,'grab',{tid:v.id});stepFor(S,1.25/S.boss.spd+.1);ok(v.held,'ranged: not caught');
 const hp0=S.boss.hp;let aimed=0,shots=0;stepFor(S,1.5,h=>h===f?{a:1}:{},S=>{for(const p of S.projs)if(p.team==='hero'&&!p.seen){p.seen=1;shots++;if(Math.abs(p.z+p.vz*p.l)<.01&&Math.abs(p.x+p.vx*p.l-S.boss.gx)<.5)aimed++}});
 ok(shots>0&&aimed===shots,`ranged: ${aimed}/${shots} shots aimed at the hand`);ok(S.boss.gdmg>0&&S.boss.gdmg===hp0-S.boss.hp,`ranged: shots on the hand did not count (hand ${S.boss.gdmg}, boss lost ${hp0-S.boss.hp})`);
 ok(Math.abs(f.x+6)<.01,'ranged: the shooter had to move')}

// 6. not freed: thrown - damage, flung outward, back on the ground, and the boss carries on
{const S=arena('vharaxis',[[STORM,4]]);const h=S.heroes[0];forceAttack(S,'grab',{tid:S.heroes[0].id});stepFor(S,1.25/S.boss.spd+.1);ok(h.held,'not caught');
 const x0=h.x;let maxVx=0;stepFor(S,2.6/S.boss.spd+.1,()=>({}),()=>{maxVx=Math.max(maxVx,Math.abs(h.vx))});
 ok(!h.held&&lost(h)>=24,`the throw did not hurt: lost ${lost(h)}`);ok(maxVx>10,'the throw did not fling the hero: vx '+maxVx);
 stepFor(S,1.2);ok(h.x>x0+3&&h.y===0,`the thrown hero did not fly outward and land (x ${x0} -> ${h.x}, y ${h.y})`);ok(S.boss.state==='idle','the boss did not finish the Grab')}

// 7. a frozen or time-stopped boss holds still: the victim stays in the hand, the hold clock stops, the throw waits
for(const st of ['freeze','tstop']){const S=arena('colossus',[[STORM,3]]);const h=S.heroes[0];forceAttack(S,'grab',{tid:S.heroes[0].id});stepFor(S,1.25/S.boss.spd+.3);ok(h.held,st+': not caught');
 const gt=S.boss.gt,y=h.y;S.boss.fz[st]=3;stepFor(S,2.9);
 ok(h.held&&Math.abs(S.boss.gt-gt)<1e-9&&h.y===y&&lost(h)===0,`${st}: the Grab moved while the boss was ${st} (gt ${gt} -> ${S.boss.gt}, held ${h.held})`);
 stepFor(S,2.8/S.boss.spd);ok(!h.held&&lost(h)>0,st+': the Grab did not resume and throw after the '+st)}
// the Grab never starts while frozen
{const S=arena('sovereign',[[STORM,3]]);const h=S.heroes[0];forceAttack(S,'grab',{tid:S.heroes[0].id});S.boss.fz.freeze=3;stepFor(S,2.5);ok(!h.held&&S.boss.st<.05,'a frozen boss closed its Grab')}

// 8. CPU allies try to free a held friend: melee CPUs go under the hand, everyone hits it (several seeds; most must succeed)
{let freedRuns=0,under=0;const N=8;
 for(let n=0;n<N;n++){const S=arena('seraph',[[STORM,3],[TITAN,-5],[FROST,-7],[RAGE,7]]);const v=S.heroes[0];for(const h of S.heroes)h.cpu=h!==v;
  forceAttack(S,'grab',{tid:S.heroes[0].id});stepFor(S,1.25/S.boss.spd+.1);if(!v.held)continue;let freed=false,near=false;
  // CPU allies play on (Frost's freeze pausing the hand is part of how they win time); stop when the Grab is over
  for(let i=0;i<60*12&&S.boss.state==='grab';i++){const I={};for(const h of S.heroes)I[h.id]=h===v?{}:cpuInput(S,h,DT);step(S,DT,I);S.fx.length=0;
   if(S.boss.state==='stag')freed=true;if(S.heroes.some(h=>h!==v&&Math.abs(h.x-S.boss.gx)<2.4&&[TITAN,RAGE].includes(h.ch)))near=true}
  if(freed)freedRuns++;if(near)under++}
 ok(under===N,`melee CPU allies went under the hand in ${under}/${N} runs`);ok(freedRuns>=N*.75,`CPU allies freed their friend in only ${freedRuns}/${N} runs`);
 console.log(`  CPU allies (Titan, Frost, Rage) freed a grabbed Storm in ${freedRuns}/${N} runs`)}

// 9. anything that ends the attack lets go: another attack forced, the boss dying, back to boss select
{const S=arena('vharaxis',[[STORM,3]]);const h=S.heroes[0];forceAttack(S,'grab',{tid:S.heroes[0].id});stepFor(S,1.25/S.boss.spd+.2);ok(h.held,'not caught');forceAttack(S,'sweep');ok(!h.held,'a new attack did not release the victim')}
{const S=arena('vharaxis',[[STORM,3],[TITAN,5]]);const h=S.heroes[0];forceAttack(S,'grab',{tid:S.heroes[0].id});stepFor(S,1.25/S.boss.spd+.2);ok(h.held,'not caught');S.boss.hp=1;
 stepFor(S,.6,o=>o===h?{}:{a:1});ok(S.boss.state==='dying'&&!h.held,'the boss died without letting go')}
{const S=arena('seraph',[[STORM,3]]);const h=S.heroes[0];forceAttack(S,'grab',{tid:S.heroes[0].id});stepFor(S,1.25/S.boss.spd+.2);ok(h.held,'not caught');toSelect(S);ok(!h.held,'boss select kept a hero held')}

// 10. the hand slams: the arm says where it lands, the ring starts there, and the hand itself hurts whoever is under it
{const S=arena('knight',[[STORM,-4]]);const h=S.heroes[0];forceAttack(S,'shock');step(S,DT,{});const b=S.boss,body=snapshot(S).b.body;
 ok(body&&body[0]==='slam'&&body[1]===-1&&Math.abs(body[4]-b.tx)<.01&&b.tx<0,'Shock: the arm does not name its hand and landing point: '+JSON.stringify(body));
 let ring=null;stepFor(S,1.1,()=>({}),S=>{const w=S.projs.filter(p=>p.k==='wave');if(!ring&&w.length)ring=w.map(p=>p.x)});
 ok(ring&&ring.every(x=>Math.abs(Math.abs(x-b.tx)-1.5)<.5),`Shock rings do not start at the hand (${b.tx}): ${ring}`);ok(lost(h)>0,'the slam did not hurt the hero under the hand')}
{const S=arena('champion',[[STORM,5]]);forceAttack(S,'maceslam');step(S,DT,{});const body=snapshot(S).b.body;ok(body&&body[0]==='slam'&&body[1]===1&&body[4]===S.boss.tx,'Mace Slam arm: '+JSON.stringify(body));
 stepFor(S,1.75);ok(snapshot(S).b.body[2]>=1,'Mace Slam arm never strikes');stepFor(S,1.5);ok(!S.boss.body,'the arm stays out after the slam')}

if(fails===f0)console.log('PASS UC-SBF13 body attacks: Grab (tell, hold, dodge, free by melee/shots/CPU, throw, freeze, release) and hand slams');
if(import.meta.url===`file:///${process.argv[1].replace(/\\/g,'/')}`||process.argv[1].endsWith('sim.body.test.mjs')){console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0)}
