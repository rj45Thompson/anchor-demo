// the heroes who start a fight do not "join" it; one who comes in during the fight does
import {newState,addHero,pickBoss,step} from './sim.js';
let bad=0;const ok=(c,m)=>{if(!c){bad++;console.log('FAIL',m)}};
const S=newState({});addHero(S,{ch:0});ok(!S.fx.some(e=>e[0]==='tx'&&/joined the fight/.test(e[1])),'no join line before the fight starts');
S.fx.length=0;S.done=[];pickBoss(S,'champion');for(let i=0;i<400;i++){step(S,1/60,{});S.fx.length=0}
addHero(S,{ch:1});ok(S.fx.some(e=>e[0]==='tx'&&/joined the fight/.test(e[1])),'a hero who joins mid-fight still gets the line (phase '+S.phase+')');
console.log(bad?'sim.join: FAILED':'PASS sim.join: no join line at the start, one mid-fight');process.exit(bad?1:0);
