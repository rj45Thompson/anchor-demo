// player-levels: the level curve, XP per fight, level-ups with their rewards, and a broken saved profile refused, never silently reset.
import {xpToNext,newProfile,fightXp,addXp,readProfile,titleFor,ringFor,LEVEL_CAP} from './progress.js';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL progress:',m)}};
for(let n=1;n<LEVEL_CAP;n++)ok(xpToNext(n+1)>xpToNext(n),'each level costs more than the last ('+n+')');
ok(fightXp({win:true,stars:3,seconds:90,team:4})>fightXp({win:false,stars:3,seconds:90,team:4}),'a win is worth more than a loss');
ok(fightXp({win:true,stars:5,seconds:90})>fightXp({win:true,stars:1,seconds:90}),'a harder boss is worth more');
ok(fightXp({win:true,stars:1,seconds:90,team:5})>fightXp({win:true,stars:1,seconds:90,team:0}),'team moves are worth XP');
let threw=false;try{fightXp({win:true,stars:0})}catch(e){threw=true}ok(threw,'a bad fight record is an error');
// one fight from level 1 with enough XP levels up, with a title; the old profile is untouched
{const p=newProfile();const {profile:q,gained}=addXp(p,xpToNext(1)+5,{win:true,boss:'champion',team:2});
 ok(q.level===2&&q.xp===5&&gained.length===1&&gained[0].title===titleFor(2),'level 1 -> 2 with 5 XP over, title '+JSON.stringify(gained));
 ok(p.level===1&&p.xp===0,'addXp does not change the profile it was given');ok(q.beaten.includes('champion')&&q.wins===1&&q.team===2,'a win records the boss, wins and team moves')}
{let p=newProfile();const big=Array.from({length:4},(_,i)=>xpToNext(i+1)).reduce((a,b)=>a+b,0);const r=addXp(p,big);ok(r.profile.level===5&&r.gained.length===4,'several levels at once: '+r.profile.level);
 ok(r.gained.some(g=>g.ring==='double'),'level 5 unlocks a ring style');ok(ringFor(5)==='double'&&ringFor(4)==='plain','ring by level')}
{const r=addXp(newProfile(),1e9);ok(r.profile.level===LEVEL_CAP&&r.profile.xp===0,'the cap holds')}
ok(readProfile(null).level===1,'no saved profile -> a new one');threw=false;try{readProfile('{"level":-1}')}catch(e){threw=true}ok(threw,'a broken saved profile is refused, not reset');
if(!fails)console.log('PASS progress: curve, fight XP, level-ups with titles and rings, cap, broken saves refused');
