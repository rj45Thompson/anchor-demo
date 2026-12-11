// player-levels: the level curve, XP per fight, level-ups with their rewards, and a broken saved profile refused, never silently reset.
import {xpToNext,newProfile,fightXp,addXp,addCoins,readProfile,titleFor,ringFor,LEVEL_CAP,nextRing,profileRows} from './progress.js';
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
// profile-card: the rows the panel shows come from the saved profile
{const nm=id=>({champion:'Cosmic Champion',vharaxis:'Vharaxis'})[id];
 const r=profileRows({...newProfile(),level:12,xp:300,total:4100,wins:9,fights:14,team:31,beaten:['champion','vharaxis']},nm);
 ok(r.level===12&&r.ring==='spiked'&&r.nextRing.level===15&&r.nextRing.ring==='flame','level 12: spiked ring, flame at 15: '+JSON.stringify(r.nextRing));
 ok(r.xpNeed===xpToNext(12)&&r.stats[0][1]===9&&r.stats[2][1]==='64%'&&r.stats[4][1]==='2 of 6'&&r.beaten.join()==='Cosmic Champion,Vharaxis','rows: '+JSON.stringify(r.stats));
 ok(profileRows(newProfile(),nm).stats[2][1]==='none yet','no fights: no win rate invented');
 ok(nextRing(30)===null&&profileRows({...newProfile(),level:LEVEL_CAP},nm).xpNeed===null,'past the last ring and at the cap: nothing next');
 let t=false;try{profileRows({...newProfile(),beaten:['nope']},nm)}catch(e){t=true}ok(t,'an unknown boss id in a saved profile is an error')}
// coins: a fight's collected coins add into the profile's total, exactly; an old save without the field reads as none collected; a broken one is refused
{let p=newProfile();ok(p.coins===0,'a new profile has no coins');for(const n of [37,0,120]){const q=addCoins(p,n);ok(q.coins===p.coins+n&&p.coins===(q.coins-n),'the fight adds exactly its '+n+' coins');p=q}
 ok(p.coins===157,'157 coins over three fights: '+p.coins);ok(addXp(p,10,{win:false}).profile.coins===157,'a fight XP award leaves the coin total alone');let th=false;try{addCoins(p,-1)}catch(e){th=true}ok(th,'a negative coin count is an error');
 ok(readProfile(JSON.stringify({v:1,level:2,xp:1,total:5,wins:0,fights:1,team:0,beaten:[]})).coins===0,'a profile saved before coins reads as 0');
 let t=false;try{readProfile(JSON.stringify({...p,coins:-3}))}catch(e){t=true}ok(t,'a broken coin total is refused');ok(profileRows(p,()=>'x').stats.some(r=>r[0]==='Coins collected'&&r[1]===157),'the profile card shows the total')}
if(!fails)console.log('PASS progress: curve, fight XP, level-ups with titles and rings, cap, broken saves refused');
