// Test entrance for the grader. Only loaded when the page is opened with ?test=1 (main.js imports it behind that flag; without the flag
// nothing here runs and nothing changes).
//   ?test=1&boss=colossus&seed=7&hero=Storm   -> straight into that fight (boss: champion knight seraph sovereign vharaxis colossus)
//   window.__brTest.state()  -> {seed, hero, boss, warning, hitsTaken, unwarned, hits:[{t,kind,src,lead,warned,dmg}]}  (a hit is "warned" when its warning was visible >= 0.6 s, REAL seconds)
//   window.__brTest.restart() -> the same boss and seed again
//   window.__brTest.boss5()  -> the boss at 5 % life: one more hit wins (the WIN screen)
//   window.__brTest.grab()   -> the boss starts a grab now (on the colossus the hero is held and THROWN)
import {makeProbe,WARN_MIN} from './testprobe.js';
import {ROSTER,MOB,BOSSES,WORLD_SPEED} from './sim.js';
import {VIEW_TELLS} from './feel.js';
export function testParams(search){const q=new URLSearchParams(search);if(q.get('test')!=='1')return null;
 const boss=q.get('boss')||'champion',seed=Number.isFinite(+q.get('seed'))&&q.get('seed')!==null&&q.get('seed')!==''?+q.get('seed')>>>0:1,heroName=q.get('hero')||'Storm';
 let ch=ROSTER.findIndex(r=>r.n.toLowerCase()===heroName.toLowerCase());if(ch<0)ch=+heroName>=0&&+heroName<ROSTER.length?+heroName:0;
 return {boss:BOSSES.some(b=>b.id===boss)?boss:'champion',seed,ch}}
// a small seeded roll (mulberry32): the same seed gives the same fight for the same inputs
export function seedRandom(seed){let s=seed>>>0;Math.random=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
export async function runTest(p,{app,startLocal,view,save}){
 const src=await (await fetch(new URL('./sim.js',import.meta.url))).text();
 let probe=null,off=null;
 const start=async()=>{seedRandom(p.seed);probe=makeProbe(src,MOB,WORLD_SPEED);globalThis.__hitProbe=probe.onHit;
  save.data.learn={...save.data.learn,tut:1,mob:1};app.role='local';app.mode='solo';app.testDone=BOSSES.map(b=>b.id).filter(i=>i!==p.boss);   // the earlier bosses count as beaten, so the colossus is open
  startLocal([p.ch],0,p.boss);if(off)clearInterval(off);off=setInterval(()=>{const S=app.S;if(S&&S.phase==='play'&&probe)probe.tick(S)},16)};
 const state=()=>{const S=app.S;if(!S||!S.boss)return null;const b=S.boss,h=S.heroes[0],sp=S.pace??WORLD_SPEED,t=VIEW_TELLS[b.state];
  const mobs=(S.mobs||[]).filter(m=>m.wind>0).map(m=>({k:m.k,x:+m.x.toFixed(1),left:+(m.wind/sp).toFixed(2)}));
  return {seed:p.seed,phase:S.phase,t:+S.t.toFixed(2),win:S.win,
   hero:h?{name:ROSTER[p.ch].n,x:+h.x.toFixed(2),y:+h.y.toFixed(2),hp:h.hp,max:h.maxHp,down:!!h.down,held:!!h.held}:null,
   boss:{id:b.id,hp:b.hp,max:b.max,state:b.state,sec:+(b.st/sp).toFixed(2),phase:b.phase,grab:b.gp||0},
   warning:{state:b.state,text:t?t[0]+': '+t[1]:null,secSinceTellStart:+(b.st/sp).toFixed(2),mark:b.tele!=null?b.tele:null,beam:b.beam?b.beam[1]:null,nova:(b.nova||0)>.05,mobsWinding:mobs},
   hitsTaken:probe?probe.hits.length:0,unwarned:probe?probe.hits.filter(x=>!x.warned).length:0,warnMinSec:WARN_MIN,hits:probe?probe.hits.slice():[]}};
 // grader hooks (only here, only with ?test=1): the boss at 5 % life (the next hit wins: the WIN screen), and a grab now (colossus: THROWN)
 const boss5=()=>{const S=app.S;if(!S||!S.boss||S.phase!=='play')return false;const b=S.boss;b.hp=Math.max(1,Math.round(b.max*.05));return true};
 const grab=()=>{const S=app.S;if(!S||!S.boss||S.phase!=='play'||S.boss.state==='intro')return false;const b=S.boss;b.state='grab';b.st=0;b.gp=0;b.gt=0;b.fired=0;b.tele=null;b.beam=null;return true};
 window.__brTest={state,restart:start,boss5,grab,params:p};
 await view.loaded;await start()}
