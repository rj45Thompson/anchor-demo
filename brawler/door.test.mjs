// The doors of the first street: both shutters stay down on a new game until its thirteen men are beaten, then they are open for good; old saves are not held back.
import * as C from "./core.js"; const DT=1/60; let bad=0; const ck=(c,w)=>{bad+=!c;console.log((c?'ok   ':'FAIL ')+w)};
function walk(g,side,secs){const says=[];for(let i=0;i<secs*60;i++){const p=g.players[0];p.hp=120;C.step(g,DT,[{x:side}]);for(const e of g.events)if(e.type==='shutter')says.push(e.why);g.events=[];if(g.area!=='spin')return[g.area,says];}return[g.area,says];}
const fresh=()=>C.newGame({seed:5}); const lessons=(g)=>{g.spawned=3;g.fighters=g.fighters.filter(f=>f.team!==1);g.lock=null;g.spawnT=1e9;};
for(const side of [-1,1]){const g=fresh();lessons(g);const [a,s]=walk(g,side,14);ck(a==='spin'&&s.length&&s.every(w=>w==='More coming'),`new game, after the three lessons, door ${side<0?'left':'right'}: shut, says ${s[0]}`);
 g.spawned=C.AREAS.spin.total;g.lock=null;const [b]=walk(g,side,14);ck(b!=='spin',`the same door after the whole street: ${b}`);}
{const g=fresh();g.spawned=13;g.spawnT=1e9;C.step(g,DT,[{}]);C.enterArea(g,'spin',8);g.spawnT=1e9;const s=JSON.parse(JSON.stringify(C.saveData(g))),h=C.newGame({seed:6});C.loadData(h,s);h.spawnT=1e9;ck(walk(h,-1,14)[0]==='yards','cleared once, saved, loaded: open for good');}
{const h=C.newGame({seed:6});const s=C.saveData(h);s.progress={yards:4};s.area='spin';C.loadData(h,s);h.spawnT=1e9;ck(walk(h,-1,14)[0]==='yards','an old save that had been on the Docks is not held back');}
for(const [k,n] of [[0,0],[1,1],[3,3],[6,3],[9,8],[12,8]]){const h=C.newGame({seed:7});h.progress.spin=k;C.revive(h);ck(h.spawned===n,`knocked out with ${k} beaten: goes on at man ${n+1}`);}
{const h=C.newGame({seed:6});h.beaten=['bigcoo'];h.spawnT=1e9;ck(walk(h,-1,14)[0]==='yards','after a leader the street is open');}
// a weak newcomer (0.6 s late, a third of his taps beside the button) who always drifts to the right: he meets the first group before any door opens, and a knock-out does not send him back to the first man
const {thumb} = await import('./tests/clumsy.mjs');
{ let met = 0, left = 0, kos = 0, back = 0, secs = [], N = 20; for (let s = 0; s < N; s++) { let a = s * 7919 + 5; const rnd = () => (a = (a * 1664525 + 1013904223) >>> 0) / 4294967296, g = C.newGame({seed: 40 + s * 17}), m = {strikes: ['jab', 'hook', 'upper', 'front', 'kick', 'heavykick'].filter((k) => C.MOVES[k])}; let o = {}, hold = 0, most = 0, saw = false, at = 0, gone = 0;
    for (let i = 0; i < 60 * 900; i++) { const T = i / 60, p = g.players[0], men = g.fighters.filter((f) => f.team === 1 && f.state !== 'ko'); if (men.length >= 3) saw = true; if (g.area !== 'spin') { gone = T; break; }
      if (g.over) { kos++; const b = g.progress.spin; C.revive(g); if (g.spawned < Math.min(b, 2)) back++; if (process.env.DBG) console.log(s, T.toFixed(0), 'ko, beaten', b, 'goes on at', g.spawned); continue; }
      const f = men.sort((x, y) => Math.abs(x.x - p.x) - Math.abs(y.x - p.x))[0], q = {}; o = i % 6 ? {stick: o.stick} : thumb(m, {x: p.x, z: p.z, f: f && {x: f.x, z: f.z}}, T, rnd); if (!f) o.stick = [1, 0];
      if (o.stick) { q.x = o.stick[0]; q.z = o.stick[1]; } if (o.button && !o.miss && rnd() < 0.8) { if (o.button === 'block') hold = T + o.hold; else if (['grab', 'jump'].includes(o.button)) q[o.button] = true; else q.move = o.button; } if (T < hold) q.block = true; C.step(g, DT, [q]); }
    if (!gone && process.env.DBG) console.log('STUCK', s, g.players[0].x.toFixed(1), g.players[0].z.toFixed(1), g.players[0].state, JSON.stringify(g.lock), g.spawned, JSON.stringify(g.progress), g.fighters.filter((f) => f.team === 1).map((f) => [f.kind, f.x.toFixed(1), f.z.toFixed(1), f.state, f.hp].join(' ')));
    met += saw; if (gone) { left++; secs.push(gone); } }
  secs.sort((x, y) => x - y); console.log(`a clumsy newcomer: first group met ${met} of ${N}, left the street ${left} of ${N}, after ${secs[secs.length >> 1]?.toFixed(0)} s (slowest ${secs[secs.length - 1]?.toFixed(0)}), ${kos} knock-outs in all`);
  ck(met === N, 'on every new game the first group is met before a door opens'); ck(left === N && secs[secs.length >> 1] < 240, 'he gets off the first street, half of them within 4 minutes'); ck(!back, 'no knock-out sends him back to the first man'); }
{ const g = fresh(); g.progress.spin = 7; C.enterArea(g, 'spin', 8); g.money = 40; g.progress.spin = 8; C.step(g, DT, [{}]); g.money = 55; ck(C.saveData(g).money === 40, 'money is kept from the last cleared group, not from the fight that will be fought again'); }
process.exit(bad?1:0);
