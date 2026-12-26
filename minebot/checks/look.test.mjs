// Node tests for the purchase look: once per wave and kind; a wave that falls due during the look comes after it and nobody is hit meanwhile. node minebot/checks/look.test.mjs
import {createWorld, step} from '../game.js';
import {createLook, LOOK_SECONDS} from '../look.js';
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } else console.log('ok  ', m); };
const RULES = [{c: 'enemy_near', a: 'SHOOT'}, {c: 'hull_low', a: 'REPAIR'}, {c: 'cargo_full', a: 'SELL'}, {c: 'can_upgrade', a: 'UPGRADE'}, {c: 'can_build', a: 'BUILD'}, {c: 'can_improve', a: 'IMPROVE'}, {c: 'always', a: 'MINE'}];
// the same loop the page runs: the sim only steps while no look holds the world
function run(w, LK, secs, onLook) { const looks = []; for (let i = 0; i < secs * 20; i++) { if (LK.holding()) LK.tick(0.05); else step(w, RULES); LK.check(w, true); const d = LK.take(false, 0.05); if (d) { looks.push({kind: d.kind, wave: w.wave}); if (onLook) onLook(d); } } return looks; }
{ // 1. four turrets are built in one wave: one look for them
  const w = createWorld(3), LK = createLook(); w.nextWave = 1e9; w.wave = 3; w.money = 600; w.pirates.length = 0; LK.check(w, true); LK.check(w, true);
  const looks = run(w, LK, 40);
  ok(w.turrets.length >= 2, `built ${w.turrets.length} turrets`);
  ok(looks.filter((l) => l.kind === 'turret').length === 1, `turrets in one wave: ${looks.filter((l) => l.kind === 'turret').length} look(s)`);
  // the next wave: a new turret gets its look again
  w.wave = 4; w.turrets.pop(); w.money = 600; const l4 = run(w, LK, 20);
  ok(l4.filter((l) => l.kind === 'turret').length === 1, `next wave, new turret: ${l4.filter((l) => l.kind === 'turret').length} look`);
}
{ // a different kind in the same wave looks; the same kind bought again in that wave does not
  const w = createWorld(4), LK = createLook(); w.nextWave = 1e9; w.wave = 6; w.pirates.length = 0; w.ore.length = 0; for (const a of [-0.9, -0.3, 0.3, 0.9]) w.turrets.push({x: 100 + Math.cos(a) * 46, y: 200 + Math.sin(a) * 46, lvl: 2, up: true});
  LK.check(w, true); LK.check(w, true); w.money = 2000; w.saving = 'second'; const a = run(w, LK, 15);
  ok(a.filter((l) => l.kind === 'drone').length === 1, `second drone: ${a.filter((l) => l.kind === 'drone').length} look`);
  w.drone2 = null; delete w.bot.second; w.money = 2000; w.saving = 'second'; const b = run(w, LK, 15);
  ok(!!w.drone2 && !b.some((l) => l.kind === 'drone'), `bought again in the same wave (drone2 ${!!w.drone2}): no second look`);
}
{ // 2. a wave falls due during a look: it waits; nobody is hit meanwhile
  const w = createWorld(5), LK = createLook(); w.wave = 3; w.money = 100; w.nextWave = 1e9; w.pirates.length = 0; LK.check(w, true); LK.check(w, true);
  let started = null, first = false, waveAt = 0, t0 = 0, hull0 = 0, wave0 = 0, baseHull0 = 0; let during = 0, bad2 = 0;
  for (let i = 0; i < 400; i++) {
    if (LK.holding()) { LK.tick(0.05); during++; if (started && (w.t !== t0 || w.wave !== waveAt || w.drone.hull !== hull0 || w.base.hull !== baseHull0)) bad2++; }
    else step(w, RULES);
    LK.check(w, true); const d = LK.take(false, 0.05);
    if (d) { started = started || d; t0 = w.t; waveAt = w.wave; hull0 = w.drone.hull; baseHull0 = w.base.hull; if (!first) { first = true; wave0 = w.wave; w.nextWave = w.t + 0.3; w.pirates.push({x: w.drone.x + 20, y: w.drone.y, hp: 50, max: 50, armour: 0}); } }
  }
  ok(!!started, 'a look started'); ok(during >= LOOK_SECONDS * 20 - 1, `the hold lasted ${(during / 20).toFixed(2)} s of world time`);
  ok(bad2 === 0, 'while the look holds: time, wave, hulls did not move');
  ok(w.wave > wave0, `the wave that fell due came after the look (wave ${wave0} -> ${w.wave})`);
}
{ // 3. several purchases in one frame: queued, most valuable first, at most three, 0.8 s each
  const w = createWorld(7), LK = createLook(); w.nextWave = 1e9; w.wave = 8; w.pirates.length = 0; w.turrets.length = 0;
  for (const a of [0, 1, 2, 3]) w.turrets.push({x: 100 + a * 10, y: 200, lvl: a === 0 ? 1 : 0, up: a === 0});
  LK.check(w, true); LK.check(w, true);
  w.turrets[0].lvl = 2; w.turrets[1].up = true; w.turrets[1].lvl = 1; w.turrets.push({x: 150, y: 200}); w.bot.drill = true; w.drone2 = {x: 150, y: 200, hull: 100, cargo: 0};
  LK.check(w, true);
  ok(LK.queued === 3, `five things bought in one frame: ${LK.queued} queued (max 3)`);
  const order = []; let d, durs = [];
  while ((d = LK.take(false, 0.05))) { order.push(d.kind); durs.push(d.dur); while (LK.tick(0.05)); }
  ok(order.join() === 'drone,elite,drill', `most valuable first: ${order.join(',')}`);
  ok(durs.every((x) => x === 0.8), `0.8 s each when queued: ${durs.join(',')}`);
  w.drone2 = null; delete w.bot.second; LK.check(w, true); w.drone2 = {x: 1, y: 1, hull: 100, cargo: 0}; LK.check(w, true);
  const one = LK.take(false, 0.05); ok(!one, 'same wave, same kind: nothing more queued');
}
{ // 4. a player who is editing a rule: the look waits, at most 5 s
  const w = createWorld(8), LK = createLook(); w.nextWave = 1e9; w.wave = 8; w.pirates.length = 0; w.turrets.length = 0; w.turrets.push({x: 100, y: 200, lvl: 1, up: true});
  LK.check(w, true); LK.check(w, true); w.turrets[0].lvl = 2; LK.check(w, true);
  let t = 0, got = null; while (t < 3 && !got) { got = LK.take(true, 0.05); t += 0.05; }
  ok(!got && LK.queued === 1, 'editing for 3 s: the look waits');
  got = LK.take(false, 0.05); ok(!!got && got.kind === 'elite', 'when the finger is up it starts (within 5 s)');
  LK.end(); w.turrets[0].lvl = 3; w.wave = 9; LK.check(w, true); LK.check(w, true);
  const w2 = createWorld(9), L2 = createLook(); w2.nextWave = 1e9; w2.wave = 8; w2.turrets.push({x: 100, y: 200, lvl: 1, up: true}); L2.check(w2, true); L2.check(w2, true); w2.turrets[0].lvl = 2; L2.check(w2, true);
  let t2 = 0, g2 = null; while (t2 < 6) { g2 = L2.take(true, 0.05) || g2; t2 += 0.05; }
  ok(!g2 && L2.queued === 0, 'still editing after 5 s: the look is dropped, nothing pops up later');
}
console.log(bad ? `${bad} FAILED` : 'look tests ok'); process.exit(bad ? 1 : 0);
