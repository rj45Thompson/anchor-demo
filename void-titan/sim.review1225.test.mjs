// review 12-25 faults fixed in sim.js. Each check failed before the fix.
import {ROSTER,newState,addHero,step,pickBoss,BOSSES} from './sim.js';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL review1225:',m)}};const DT=1/60;
// 10: a boss that is dying is dead: the last hero going down in its death scene must not turn the win into a DEFEAT
{const S=newState();const h=addHero(S,{ch:0});pickBoss(S,'champion');S.boss.state='dying';S.boss.st=0;S.boss.hp=0;h.hp=0;h.down=true;h.downT=0;
 for(let i=0;i<60*12&&S.phase==='play';i++)step(S,DT,{});
 ok(S.phase==='end'&&S.win===true,'a dead boss with every hero down ends as a win (phase '+S.phase+', win '+S.win+')');
 const S2=newState();const h2=addHero(S2,{ch:0});pickBoss(S2,'champion');S2.boss.state='dying';S2.boss.st=0;S2.boss.hp=0;h2.inv=0;h2.hp=h2.maxHp;S2.mobs=[{id:1,k:'grunt',x:h2.x,y:0,vy:0,vx:0,face:1,hp:60,max:60,cd:0,wind:.01,hurt:0,stun:0,guard:0}];
 const hp0=h2.hp;for(let i=0;i<30;i++)step(S2,DT,{});ok(h2.hp===hp0,'minions of a dying boss do not hurt (hp '+h2.hp+' of '+hp0+')')}
if(!fails)console.log('PASS review1225 sim: dying boss never ends as DEFEAT');
