// UC-SBF29 2: the view's wind-up must end exactly when the sim strikes. bossanim.js keeps its own table of strike times (b.spd is not
// in the snapshot), so this runs every attack the table says the sim telegraphs and checks the table against the sim's own strike
// moment: b.fired, a new boss projectile, a beam, the tele line going out, the shield wall, a grab closing, a brood wave. A
// changed telegraph in sim.js (h-pace work, a rebalance) fails here instead of drifting the wind-up off the strike.
import {newState,addHero,pickBoss,step,forceAttack,snapshot,BOSS_ATTACKS,bossDef} from './sim.js';
import {TIMING,strikes,spdOf,BossAnim} from './bossanim.js';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL bossanim:',m)}};

const mark=S=>{const b=S.boss;return {f:b.fired||0,p:S.projs.filter(p=>p.team==='boss').length,beam:!!b.beam,tele:b.tele!=null,wall:b.wall||0,
 gp:b.state==='grab'?(b.gp||0):-1,mobs:(S.mobs||[]).length,pull:S.heroes.some(h=>h.pull)?1:0,f2:b.state==='gravwell'&&b.fired?1:0}};
function run(k,boss,phase=1){const S=newState();addHero(S,{owner:'t',ch:0});S.heroes[0].x=4;if(boss==='colossus')S.done=['champion','knight','seraph','sovereign','vharaxis'];if(!pickBoss(S,boss))throw new Error('pick '+boss);
 const hold=()=>{const h=S.heroes[0];h.hp=h.maxHp;h.down=false;if(S.boss.state==='idle'){S.boss.next=99;S.boss.supT=99}};
 for(let i=0;i<600&&S.boss.state!=='idle';i++){step(S,1/60,{});hold();S.fx.length=0}
 if(phase>1){S.boss.phase=phase}
 step(S,1/60,{});hold();S.fx.length=0;   // one idle step so b.spd is computed for this phase
 forceAttack(S,k);const out=[];let prev=mark(S),lastSt=0,dst=0,spd=S.boss.spd,snapSpd=null;
 for(let i=0;i<60*8&&S.boss.state===k;i++){step(S,1/60,{});hold();S.fx.length=0;if(S.boss.state!==k)break;
  const m=mark(S),st=S.boss.st;dst=Math.max(dst,st-lastSt);lastSt=st;
  if(snapSpd==null){const sb=snapshot(S).b;snapSpd=spdOf(sb,bossDef(boss));spd=S.boss.spd}
  const ev=[m.f>prev.f&&'fired',m.p>prev.p&&'proj',m.beam&&!prev.beam&&'beam',prev.tele&&!m.tele&&'tele-off',m.wall>prev.wall&&'wall',m.gp>0&&prev.gp===0&&'grab',m.mobs>prev.mobs&&'brood',m.pull>prev.pull&&'pull'].filter(Boolean);
  if(ev.length)out.push({st,ev});prev=m}
 return {out,spd,snapSpd,dst,L:((bossDef(boss).stars)||5)+S.boss.phase-1}}

const WHO={brood:'knight',grab:'sovereign',lance:'knight',shieldwall:'knight',halo:'seraph',feathers:'seraph',gravwell:'sovereign',devour:'vharaxis',
 meteors:'vharaxis',collapse:'colossus',horizon:'colossus',maceslam:'champion',nova:'vharaxis'};
let checked=0;
for(const k of Object.keys(BOSS_ATTACKS)){const T=TIMING[k];ok(!!T,'no timing for boss attack '+k+' (bossanim.js TIMING)');if(!T||T.sim===false)continue;
 for(const phase of [1,3]){const boss=WHO[k]||'knight';const r=run(k,boss,phase);
  ok(Math.abs(r.snapSpd-r.spd)<1e-9,`${k}: spdOf(snapshot) ${r.snapSpd} != sim b.spd ${r.spd}`);
  const want=strikes(k,r.spd,r.L,99);ok(r.out.length>0,`${k} p${phase}: the sim never struck`);if(!r.out.length)continue;
  const got=r.out[0].st,tol=r.dst+1e-6;
  ok(got>=want[0]-1e-6&&got-want[0]<=tol,`${k} p${phase}: view strikes at ${want[0].toFixed(3)}, sim at ${got.toFixed(3)} (${r.out[0].ev})`);
  if(T.gap){const g2=r.out.filter(o=>o.ev.includes('proj'))[1];ok(g2&&Math.abs(g2.st-want[1])<=tol+1e-6,`${k} p${phase}: second pulse view ${want[1]&&want[1].toFixed(3)}, sim ${g2&&g2.st.toFixed(3)}`)}
  if(T.t2){const s2=r.out.find(o=>o.ev.includes('fired'));ok(s2&&Math.abs(s2.st-want[want.length-1])<=tol+1e-6,`${k} p${phase}: second strike view ${want[want.length-1].toFixed(3)}, sim ${s2&&s2.st.toFixed(3)}`)}
  checked++}}
ok(checked>=28,'checked '+checked+' attack/phase pairs');
// the layer itself: idle is never still, a frozen boss holds still, dying lets go, a heavy hit flinches more than a light one
{const A=new BossAnim(),def=bossDef('knight'),b={id:'knight',state:'idle',st:0,phase:1,hp:100,max:100,fz:{}},H=[{x:3,y:0,down:false}];
 const xs=[];for(let i=0;i<300;i++){A.update(b,def,H,1/60);xs.push(A.R.y+A.R.x+A.R.rz)}const span=Math.max(...xs)-Math.min(...xs);ok(span>.2,'idle moves: span '+span.toFixed(3));
 const fr={...b,fz:{freeze:2}},r0=JSON.stringify(A.update(fr,def,H,1/60));ok(JSON.stringify(A.update(fr,def,H,1/60))===r0,'a frozen boss holds still');
 const hitW=w=>{const C=new BossAnim();for(let i=0;i<60;i++)C.update(b,def,H,1/60);C.event(['k',0,0,w]);let m=0;for(let i=0;i<30;i++){C.update(b,def,H,1/60);m=Math.max(m,Math.abs(C.B.flinch))}return m};
 ok(hitW(2)>hitW(0)*1.5,'a heavy flinches more than a light');
 const D=new BossAnim();for(let i=0;i<60;i++)D.update(b,def,H,1/60);for(let i=0;i<120;i++)D.update({...b,state:'dying'},def,H,1/60);ok(Math.abs(D.R.x)+Math.abs(D.R.y)<1e-3,'dying lets the layer go');
 const P=new BossAnim();P.update(b,def,H,1/60);for(let i=0;i<30;i++)P.update({...b,phase:2},def,H,1/60);ok(P.B.roar>.5,'a phase change roars')}
// UC-SBF30 1: the damage levels step at 80 / 60 / 40 / 20 / 10 % health, never go down as health falls, and a whole boss is level 0
{const {levelOf}=await import('./bosslevel.js');const want=[[1,0],[.8,0],[.79,1],[.6,1],[.59,2],[.39,3],[.19,4],[.1,4],[.09,5],[0,5]];
 for(const [f,l] of want)ok(levelOf(f)===l,`levelOf(${f}) = ${levelOf(f)}, want ${l}`);let last=0;for(let f=1;f>=0;f-=.01){const l=levelOf(f);ok(l>=last,'level fell at '+f);last=l}}
if(!fails)console.log('PASS bossanim: '+checked+' attack/phase strike times match the sim; idle, freeze, flinch, dying, roar');
if(import.meta.url===`file://${process.argv[1].replace(/\\/g,'/').replace(/^([A-Za-z]):/,'/$1:')}`||process.argv[1].endsWith('bossanim.test.mjs')){console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0)}
