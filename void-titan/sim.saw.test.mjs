// chainsaw upgrade (RJ 12-10: "chainsaw upgrade which is very loud cool wind up like a gatling"): the ramp, damage per second at each
// stage MEASURED in the sim (not read back from the formula), the trigger rules, and the online path (the room server runs this sim with
// inputs it rebuilds from {t:'in',s:{l,r,a},c} messages, server/worker.js).
import {ROSTER,newState,addHero,step,pickBoss,snapshot,shopAct,toSelect,attackData,SAW,sawRate,sawDps,sawStage,ITEM_BY,BOSS_REACH} from './sim.js';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL saw:',m)}};
const DT=1/60;
// 1. the ramp: linear rate r0 -> r1 over rev 0..1, stages 1-4, full spin in SAW.spin s, coast down in SAW.coast s
ok(sawRate(0)===SAW.r0&&sawRate(1)===SAW.r1&&sawRate(2)===SAW.r1&&sawRate(-1)===SAW.r0,'rate clamps to r0..r1');
{let m=true;for(let r=0;r<1;r+=.01)m=m&&sawRate(r+.01)>sawRate(r);ok(m,'rate rises with rev all the way (gatling ramp)')}
ok(sawStage(0)===0&&sawStage(.1)===1&&sawStage(.5)===2&&sawStage(.9)===3&&sawStage(1)===4,'stages 0 (off), 1-3 (spinning up), 4 (full)');
ok(ITEM_BY.saw&&ITEM_BY.saw.cost>0&&ITEM_BY.saw.saw===1&&!ITEM_BY.saw.act,'the saw is a shop item with no button (held light is its trigger)');
const CH=n=>ROSTER.findIndex(r=>r.n===n);
function quiet(hero='Storm',items=['saw']){const S=newState();const h=addHero(S,{ch:CH(hero)});S.phase='select';h.gold=5000;for(const id of items)shopAct(S,h.id,{t:'buy',id});
 pickBoss(S,'champion');Object.assign(S.boss,{state:'idle',st:0,rise:S.boss.rest,next:999,supT:999,hp:1e7,max:1e7});S.mobs=[];h.inv=999;h.hp=h.maxHp=99999;h.x=0;
 for(let i=0;i<10;i++)step(S,DT,{[h.id]:{pc:{...h.pc}}});S.fx.length=0;return {S,h}}
// the server's own rebuild of a player's input message (server/worker.js 'in')
const wire=(h,s)=>{const m=JSON.parse(JSON.stringify({t:'in',s,c:{...h.pc}}));return {l:!!m.s.l,r:!!m.s.r,a:!!m.s.a,pc:m.c||{}}};
function hold(S,h,sec,a=true){const n=Math.round(sec/DT);for(let i=0;i<n;i++){step(S,DT,{[h.id]:wire(h,{a})});S.boss.next=999;S.boss.supT=999;S.mobs=[]}}
// 2. holding revs it up, letting go coasts it down, a re-grip keeps the spin
{const {S,h}=quiet();hold(S,h,SAW.spin*.5);ok(Math.abs(h.sawR-.5)<.02,'half the spin time held: rev '+h.sawR.toFixed(3));
 hold(S,h,SAW.spin*.5+.05);ok(h.sawR===1&&sawStage(h.sawR)===4,'full spin after SAW.spin s');
 hold(S,h,SAW.coast*.5,false);ok(Math.abs(h.sawR-.5)<.02,'let go: coasts to half in half the coast time ('+h.sawR.toFixed(3)+')');
 hold(S,h,.2);ok(h.sawR>.5,'a quick re-grip keeps the spin it had');hold(S,h,SAW.coast+.1,false);ok(h.sawR===0,'coasts to a stop')}
// 3. damage per second at each stage, measured on the boss (a level-1 hero with no damage items: multiplier 1)
{const per=[];for(let st=1;st<=4;st++){const {S,h}=quiet();const lo=(st-1)/3,from=st===4?1:lo+.02,to=st===4?1:st/3-.02;
  if(from>0)hold(S,h,from*SAW.spin);const hp0=S.boss.hp,t0=S.t;const span=st===4?2:(to-from)*SAW.spin;hold(S,h,span);const dps=(hp0-S.boss.hp)/(S.t-t0);
  const want=st===4?sawDps(1):SAW.dmg*(sawRate(from)+sawRate(to))/2;per.push(dps);
  const err=Math.abs(dps-want)*(S.t-t0);   // in damage over the window: ticks are whole, so a window is right to within one tick either side
  ok(err<=SAW.dmg*1.5,'stage '+st+': measured '+dps.toFixed(1)+' damage/s, the ramp says '+want.toFixed(1)+' (off by '+err.toFixed(1)+' damage in '+(S.t-t0).toFixed(2)+' s)')}
 ok(per.every((v,i)=>!i||v>per[i-1]),'damage per second climbs stage by stage: '+per.map(v=>v.toFixed(0)).join(' < '));
 const L=attackData(ROSTER[CH('Storm')],0,false),jab=L.dmg/L.dur;
 ok(per[0]<jab&&per[3]>jab*1.4,'the saw starts below a light jab ('+jab.toFixed(0)+'/s) and ends well above it (the reward for committing)');
 console.log('  saw damage per second by stage (measured): '+per.map((v,i)=>'S'+(i+1)+' '+v.toFixed(1)).join(', ')+'; light jab '+jab.toFixed(1))}
// 4. the trigger: with the saw, light never jabs; medium and heavy still swing; out of reach it pre-spins without cutting
{const {S,h}=quiet();hold(S,h,.5);ok(!h.act&&h.sawR>0&&h.sawC===1,'held light with the saw: no jab, the saw cuts the boss');
 const {S:S2,h:h2}=quiet();step(S2,DT,{[h2.id]:{pc:{...h2.pc,hv:(h2.pc.hv||0)+1}}});ok(h2.act&&h2.act.w===2,'heavy still swings with the saw');
 const {S:S3,h:h3}=quiet();h3.x=BOSS_REACH+2;const hp=S3.boss.hp;hold(S3,h3,1);ok(S3.boss.hp===hp&&h3.sawR>.3&&h3.sawC===0,'out of reach it revs (pre-spin) but cuts nothing');
 const {S:S4,h:h4}=quiet('Storm',[]);hold(S4,h4,.5);ok(h4.sawR===0&&(h4.act||S4.boss.hp<1e7),'without the saw, held light jabs as before')}
// 5. the view's events: a 'saw' fx per tick with the stage, the summed number, the start and gore sounds, and no per-tick number
{const {S,h}=quiet();const ev=[];for(let i=0;i<Math.round(1.2/DT);i++){step(S,DT,{[h.id]:wire(h,{a:true})});ev.push(...S.fx);S.fx.length=0}
 const saws=ev.filter(e=>e[0]==='saw'),nums=ev.filter(e=>e[0]==='tx'&&/^\d+$/.test(e[1]));
 ok(saws.length>=5&&saws.every(e=>e[1]===h.id&&e[2]>=1&&e[2]<=4),'fx saw per tick carries the hero and stage ('+saws.length+' ticks in 1.2 s)');
 ok(nums.length>=2&&nums.length<=Math.ceil(1.2/SAW.num)+1,'the damage shows as a sum every '+SAW.num+' s ('+nums.length+' numbers), not one per tick');
 ok(ev.some(e=>e[0]==='s'&&e[1]==='saw_start')&&ev.some(e=>e[0]==='s'&&e[1]==='saw_gore'),'the wind-up and the gore sounds play')}
// 6. online: the snapshot carries the rev and the contact (guests draw and hear the saw from it); a new fight starts the saw cold
{const {S,h}=quiet();hold(S,h,1);const snap=JSON.parse(JSON.stringify(snapshot(S))).h[0];ok(snap.sawR>.3&&snap.sawC===1&&snap.items.includes('saw'),'snapshot: sawR '+snap.sawR+', sawC '+snap.sawC);
 toSelect(S);pickBoss(S,'knight');ok(h.sawR===0&&h.sawC===0,'a new fight starts the saw cold')}
// 7. a big close hit (heavy on the boss) tells the view to bloody that player's screen; a ranged shot from far away does not
{const {S,h}=quiet('Titan',[]);const ev=[];step(S,DT,{[h.id]:{pc:{...h.pc,hv:(h.pc.hv||0)+1}}});for(let i=0;i<60;i++){step(S,DT,{[h.id]:{pc:{...h.pc}}});ev.push(...S.fx);S.fx.length=0}
 ok(ev.some(e=>e[0]==='gb'&&e[1]===h.id),'a heavy up close emits fx gb for the hitter');
 const {S:S2,h:h2}=quiet('Frost',[]);h2.x=9;const ev2=[];for(let i=0;i<90;i++){step(S2,DT,{[h2.id]:{pc:{...h2.pc,hv:(h2.pc.hv||0)+(i===0?1:0)}}});ev2.push(...S2.fx);S2.fx.length=0}
 ok(!ev2.some(e=>e[0]==='gb'),'a heavy shot from 9 away is not up close (no gb)')}
if(!fails)console.log('PASS chainsaw: ramp, measured damage per second per stage, trigger rules, view events, snapshot + server input path, gb');
