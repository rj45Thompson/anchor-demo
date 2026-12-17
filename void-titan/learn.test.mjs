// learn.js: frame data read from the sim, the move list for every hero, the tutorial order, the stored once-per-profile flag.
import {ROSTER,newState,addHero,step,pickBoss,attackData,RANGED,ACTION_SPEED} from './sim.js';
import {frameRows,moveListHtml,createTutorial,TUT_STEPS,readLearn,LABELS,MOB_HINT,hintBearer,tutorDanger,lessonOn,safeOn,LESSON_MAX} from './learn.js';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL learn:',m)}};
const DT=1/60;
// UC-SBF26 3d measured: the frames the move list shows for Storm's LIGHT and HEAVY are the steps the sim really takes (within one frame: the act clock adds 1/60 steps, which can land a hair under the end)
{const r=ROSTER[0],rows=frameRows(r);for(const [k,w] of [['a',0],['hv',2]]){const S=newState({});const h=addHero(S,{ch:0});pickBoss(S,'champion');Object.assign(S.boss,{state:'idle',st:0,rise:S.boss.rest,next:999,supT:999});h.x=0;h.inv=99;
  step(S,DT,{[h.id]:{pc:{[k]:1}}});let n=1;while(n<300&&h.act){S.boss.next=999;step(S,DT,{[h.id]:{pc:{[k]:1}}});n++}const x=rows.find(o=>o.w===w&&!o.alt);ok(Math.abs(n-1-x.total)<=1,r.n+' '+x.n+': the act lived '+(n-1)+' steps after the press, the move list says '+x.total)}}
// frame data: melee rows are attackData in frames and add up to the move's length; light < medium < heavy; ranged heroes fire on the press
// UC-SBF26 3d: the rows are REAL frames; every attack but the light runs on the action clock, so its seconds are divided by ACTION_SPEED
const RF=(s,w)=>Math.round((w===0?s:s/ACTION_SPEED)*60);
for(const r of ROSTER){const rows=frameRows(r);
 if(r.melee){ok(rows.length===4,r.n+' four melee rows (light, light 2, medium, heavy)');
  for(const x of rows){const d=attackData(r,x.w,x.alt);ok(x.startup===RF(d.a0,x.w)&&x.startup+x.active===RF(d.a1,x.w)&&x.total===RF(d.dur,x.w)&&x.startup+x.active+x.recovery===x.total&&x.dmg===d.dmg,r.n+' '+x.n+' frames match attackData');ok(x.active>0&&x.recovery>0,r.n+' '+x.n+' has an active window and a recovery')}
  ok(rows[0].startup<=rows[2].startup&&rows[2].startup<=rows[3].startup,r.n+' startup order light<=medium<=heavy')}
 else{ok(rows.length===3&&rows.every((x,i)=>x.ranged&&x.startup===0&&x.dmg===RANGED.dmg[i]&&x.total===RF(RANGED.dur[i],i)),r.n+' ranged rows come from RANGED')}
 const html=moveListHtml(ROSTER.indexOf(r),0);
 ok(html.includes(r.n)&&r.ab.every(a=>html.includes(a.n.replace(/&/g,'&amp;'))),r.n+' move list names the hero and all three specials');
 ok(/LIGHT/.test(html)&&/MEDIUM/.test(html)&&/HEAVY/.test(html)&&/COMBO/.test(html)&&/DROP/.test(html)&&/double jump/.test(html)&&/REVIVE/.test(html),r.n+' move list has the three weights, the combo, drop, double jump and revive');
 ok(/\bF\b/.test(html)&&/pad X/.test(html)&&/touch LIGHT/.test(html),r.n+' move list gives keyboard, pad and touch buttons');
 ok(moveListHtml(ROSTER.indexOf(r),1).includes(LABELS[1].a),r.n+' the second couch player sees their own keys')}
// the ranged constants are what the sim fires with (the refactor changed no number): a ranged hero's light holds the swing for RANGED.dur[0]
{const S=newState(),ch=ROSTER.findIndex(r=>!r.melee),h=addHero(S,{ch});pickBoss(S,'champion');Object.assign(S.boss,{state:'idle',rise:S.boss.rest,next:999,supT:999});h.inv=999;
 for(let i=0;i<10;i++){step(S,DT,{[h.id]:{pc:{...h.pc}}});S.fx.length=0}
 step(S,DT,{[h.id]:{pc:{...h.pc,a:(h.pc.a||0)+1}}});ok(h.act&&h.act.k==='shoot'&&h.act.dur===RANGED.dur[0],'a ranged light uses RANGED.dur')}
// the tutorial: a fresh profile walks the six prompts in order, a press that came before a prompt does not count, finishing returns null
{const pc={u:0,d:0,a:0,m:0,hv:0,s0:0,s1:0,s2:0},held={l:false,r:false},c={held,pc,revives:0},T=createTutorial();
 let r=T.tick(DT,c);ok(r&&r.step===0&&!r.ok,'starts on MOVE');pc.u++;pc.a++;r=T.tick(DT,c);ok(r.step===0,'a jump and a hit do not finish MOVE');
 const seq=[['l',()=>{held.l=true}],['u',()=>{pc.u++}],['d',()=>{pc.d++}],['hit',()=>{pc.m++}],['sp',()=>{pc.s1++}],['rev',()=>{c.revives++}]];
 for(let i=0;i<seq.length;i++){ok(T.index===i,'step '+i+' is current');seq[i][1]();r=T.tick(DT,c);ok(r&&r.ok&&r.step===i,'step '+i+' done shows its check');for(let k=0;k<50&&T.tick(DT,c);k++);}
 ok(T.done&&T.tick(DT,c)===null,'after the last prompt the tutorial is finished and shows nothing');
 ok(TUT_STEPS.map(s=>s.id).join()==='move,jump,drop,hit,special,revive','prompts in the order move, jump, drop, hit, special, revive')}
// the revive prompt never waits forever (a solo player has nobody to revive): after 9 s it counts as read
{const pc={u:0,d:0,a:0,m:0,hv:0,s0:0,s1:0,s2:0},held={l:true,r:false},c={held,pc,revives:0},T=createTutorial();
 const go=(f)=>{f();T.tick(DT,c);for(let k=0;k<50;k++)T.tick(DT,c)};
 go(()=>{});go(()=>pc.u++);go(()=>pc.d++);go(()=>pc.a++);go(()=>pc.s0++);
 ok(T.index===5,'four prompts done, revive is up');for(let t=0;t<8;t+=DT)T.tick(DT,c);ok(!T.done,'revive still waits at 8 s');for(let t=0;t<3;t+=DT)T.tick(DT,c);ok(T.done,'revive counts as read after 9 s')}
// tutorial-yields-danger: a healthy hero keeps the card; under 30 % or down hides it; an ally's danger does not; a stopped clock passes no step
{const h=(id,hp,down)=>({id,hp,maxHp:100,down});
 ok(!tutorDanger({h:[h(1,30),h(2,5)]},[1]),'30 % is not danger, and an ally near death is not mine');
 ok(tutorDanger({h:[h(1,29)]},[1]),'under 30 % is danger');ok(tutorDanger({h:[h(1,0,true)]},[1]),'a downed hero is danger');
 const pc={u:0,d:0,a:0,m:0,hv:0,s0:0,s1:0,s2:0},c={held:{l:false,r:false},pc,revives:0},T=createTutorial();
 T.tick(DT,c);c.held.l=true;let r;for(let k=0;k<200;k++)r=T.tick(0,c);ok(r.ok&&T.index===0,'walking under the hidden card counts but the step waits to be seen');
 for(let k=0;k<50;k++)T.tick(DT,c);ok(T.index===1,'back in view, the check shows and the next step follows')}
// stored flag: nothing stored = a fresh profile; a returning profile has tut set; a broken value is an error, not a reset
ok(JSON.stringify(readLearn(null))==='{}'&&readLearn('{"tut":1}').tut===1,'readLearn: fresh vs returning');
{let threw=false;try{readLearn('{nope')}catch(e){threw=true}ok(threw,'readLearn refuses a broken value')}
ok(/guard/i.test(MOB_HINT)&&/light/i.test(MOB_HINT),'the shield hint names the rule');
// mobhint-probe-flake: no hint while the bearer is still dropping in; it points at one that has landed
{const row=(id,k,y,guard)=>[id,k,-6,y,1,1,guard];
 const air=hintBearer([row(1,'shield',6.36,3),row(2,'grunt',0,0)]);ok(air.any&&air.at===null,'a falling shield-bearer gets no hint yet');
 ok(hintBearer([row(1,'shield',6.36,3),row(3,'shield',0,3)]).at[0]===3,'the landed shield-bearer is the one pointed at');
 ok(!hintBearer([row(1,'shield',0,0)]).any&&!hintBearer(undefined).any,'a broken guard or no minions: nothing to teach')}
// aaa-tutorial-first-fight: the lesson holds the fight on MOVE and JUMP only, only in a local fight, and never longer than LESSON_MAX
{const at=i=>({index:i});
 ok(lessonOn('local',at(0),0)&&lessonOn('local',at(1),19),'MOVE and JUMP hold the fight');
 ok(!lessonOn('local',at(2),5),'from DROP on, the fight is on');ok(!lessonOn('local',null,0),'skipped or returning: no lesson');
 ok(!lessonOn('guest',at(0),0),'online: no lesson');ok(!lessonOn('local',at(0),LESSON_MAX),'a player who never moves is attacked after LESSON_MAX');ok(safeOn('local',at(0))&&safeOn('local',at(1)),'pt-first-boss-phone: MOVE and JUMP unfinished = no damage');ok(!safeOn('local',at(2))&&!safeOn('local',null)&&!safeOn('guest',at(0)),'pt-first-boss-phone: from DROP on, skipped, or online: damage as usual')}
if(!fails)console.log('PASS learn: frame data = attackData for every hero, move list per hero, tutorial order and finish, stored flags');
