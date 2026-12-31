// Save safety (node, no browser): an old save loads without loss; broken ones are refused, never crash; sanitising; a street left in the middle starts over with the purse it began with
// (no farming by reloading), never drops the player among foes; a knocked-out state is not saved by saveData's callers (main.js).   node brawler/tests/savesafe.mjs
import * as C from '../core.js';
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const fresh = () => { const g = C.newGame(1, ['mags']); return g; };
// 1. an old v1 save from before today: no gear field, x as a number
const old = {v: 1, area: 'market', x: 20.4, money: 87, score: 1200, beaten: ['baker'], progress: {a: 2}, players: [{kind: 'mags', look: 'mags', stats: {punch: 10, kick: 12}, moves: ['jab', 'hook'], special: 'lightning'}]};
{ const g = fresh(); C.loadData(g, JSON.parse(JSON.stringify(old))); ok(g.money === 87 && g.score === 1200 && g.beaten.includes('baker') && g.players[0].moves.includes('hook') && g.area === 'market', `old save loads without loss: ${g.area} ${g.money} ${g.beaten} ${g.players[0].moves}`); ok(g.players[0].inv >= 1.4, 'invulnerable 1.5 s after loading'); }
// 2. broken
ok(!C.checkSave(null) && !C.checkSave({}) && !C.checkSave({v: 2, players: [{kind: 'mags'}]}) && !C.checkSave({v: 1, players: []}) && !C.checkSave({v: 1, players: [{kind: 'baker'}]}) && !C.checkSave({v: 1, players: [{kind: 'nonsense'}]}), 'null, {}, wrong version, no players, a foe kind or an unknown kind are refused');
try { JSON.parse('{"v":1,"area":"spin","pl'); ok(false, 'truncated JSON parses?!'); } catch (e) { ok(true, 'truncated JSON fails to parse (main.js keeps it as .bad and shows no CONTINUE)'); }
{ const g = fresh(); C.loadData(g, {v: 1, area: 'nowhere', x: NaN, money: null, score: 'x', beaten: 'no', progress: null, players: [{kind: 'mags', stats: {punch: NaN, bogus: 5, kick: 14}, moves: ['nope', 'jab'], special: 'nope', gear: ['knuckles', 'rocket', 7]}]});
  ok(g.area === 'spin' && g.money === 0 && g.score === 0 && Array.isArray(g.beaten) && typeof g.progress === 'object', `garbage fields get defaults: area ${g.area}, money ${g.money}, score ${g.score}`);
  ok(Number.isFinite(g.players[0].stats.punch) && g.players[0].stats.kick === 14 && !('bogus' in g.players[0].stats) && g.players[0].moves.join() === 'jab' && g.players[0].gear.join() === 'knuckles', `stats/moves/gear are sanitised: punch ${g.players[0].stats.punch}, moves ${g.players[0].moves}, gear ${g.players[0].gear}`); }
// 3. mid-street, a street without a leader (Spin Street): it starts over, so the save keeps the purse it began with, twice in a row equal
{ const g = fresh(); g.money = 10; C.enterArea(g, 'spin', 14); const start = g.money; g.money = start + 55; g.spawned = 1; C.spawnForTest(g, 'pigeon', 18, 2);
  const d1 = C.saveData(g); ok(d1.money === start && d1.x === null, `mid-street save keeps the purse the street began with (${d1.money} of ${g.money}) and no x (the street starts over)`);
  const g2 = fresh(); C.loadData(g2, d1); g2.money += 40; g2.spawned = 1; C.spawnForTest(g2, 'pigeon', 18, 2); const d2 = C.saveData(g2); const g3 = fresh(); C.loadData(g3, d2); ok(g3.money === start, `reload mid-fight twice in a row: purse equal (${g3.money} = ${start}): no coin farming by reloading`);
  // the street cleared: the real purse and x
  g.fighters.filter((f) => f.team === 1).forEach((f) => { f.state = 'ko'; f.hp = 0; }); g.spawned = C.AREAS.spin.total; const d3 = C.saveData(g); ok(d3.money === g.money && Number.isFinite(d3.x), `cleared street: the real purse (${d3.money}) and x ${d3.x} are saved`); }
// 3b. a leader's street (rule of f93c8003, 12-28): the foes who are down stay down, so the quarters they paid are saved. Played for real: every foe is knocked out by a blow and pays; one run saves and reloads after every
// single knock-out. It may not meet more foes, or hold more money, than the street has in it
for (const area of ['yards', 'market', 'ledger', 'tower']) {
  const A = C.AREAS[area], most = Math.max(...A.gang.map((k) => C.KINDS[k].coins[1])) * A.total;
  const run = (reload) => {
    let g = fresh(), kills = 0, seen = 0, lost = false; g.money = 10; g.beaten = [...(A.locked || [])]; C.enterArea(g, area, 14);
    for (let t = 0; t < 60 * 300 && !g.fighters.some((f) => C.KINDS[f.kind].boss); t++) {
      const p = g.players[0], e = g.fighters.filter((f) => f.team === 1 && f.state !== 'ko').sort((q, r) => Math.abs(q.x - p.x) - Math.abs(r.x - p.x))[0]; p.hp = C.maxHp(p); g.events = [];
      if (e) e.hp = Math.min(e.hp, 1);
      for (const c of g.coins) { c.x = p.x; c.z = p.z; }   // everything they drop is picked up
      const dx = e ? e.x - p.x : 1, dz = e ? e.z - p.z : 0;
      const L = g.lock, mid = L ? (L.lo + L.hi) / 2 : 0, out = L && e && (e.x > L.hi + 0.3 || e.x < L.lo - 0.3);   // a foe outside the fence: step back and let him come in
      C.step(g, 1 / 60, [out ? {x: Math.abs(p.x - mid) > 1.5 ? Math.sign(mid - p.x) : 0} : Math.abs(dx) > 1 || Math.abs(dz) > 0.3 ? {x: Math.sign(dx), z: Math.abs(dz) > 0.15 ? Math.sign(dz) : 0} : {x: Math.sign(dx) * 0.2, punch: t % 12 === 0}]);
      kills += g.events.filter((q) => q.type === 'ko' && C.KINDS[q.kind].team === 1).length;
      if (reload && seen !== kills && !g.coins.length) { seen = kills; const before = g.money, h = fresh(); C.loadData(h, JSON.parse(JSON.stringify(C.saveData(g)))); if (h.money !== before) lost = true; g = h; }
    }
    return {kills, money: g.money - 10, boss: g.fighters.some((f) => C.KINDS[f.kind].boss), lost};
  };
  const a = run(false), b = run(true);
  ok(a.boss && b.boss && a.kills === A.total && b.kills === A.total && b.money > 0 && b.money <= most && !b.lost, `${A.name}: reloading after every knock-out meets the same ${b.kills} foes (straight through ${a.kills}, the street has ${A.total}) and holds $${b.money} (straight through $${a.money}, at most $${most}); no quarter is lost`);
}
// 4. a shop or a street without a gang is always "cleared"
{ const g = fresh(); C.enterArea(g, 'oddshop', 2); g.money = 33; ok(C.saveData(g).money === 33, 'in the shop the purse is saved as it is'); }
// 5. buy mid-street, reload twice: purse + gear worth the same or less, never more
{ const g = fresh(); C.enterArea(g, 'spin'); g.money = 10; C.enterArea(g, 'market', 14); g.money = 10 + 40; g.spawned = 1; C.spawnForTest(g, 'pigeon', 18, 2); const before = g.money;
  C.enterArea(g, 'oddshop', 2); /* the shop: the street's own purse is the purse of now */ const price = 30; C.buy(g, g.players[0], 'odd', 'knuckles'); const after = g.money; const d1 = C.saveData(g);
  const h = fresh(); C.loadData(h, d1); const d2 = C.saveData(h); const k = fresh(); C.loadData(k, d2);
  ok(after === before - price && h.money <= after && k.money === h.money, `buy in the shop (${before} -> ${after}), reload twice: the purse is ${h.money} then ${k.money}, never above what is left (${after})`); ok(h.players[0].gear.includes('knuckles') && k.players[0].gear.includes('knuckles'), 'the knuckles stay'); }
for (const [area, keeps, why] of [['spin', 0, 'starts over: only what it began with, minus the price'], ['market', 25, 'its beaten foes stay beaten: what is left in the hand']]) { const g = fresh(); C.enterArea(g, area, 14); g.money = 55; g.entryMoney = 20; g.spawned = 1; C.spawnForTest(g, 'pigeon', 18, 2); C.buy(g, g.players[0], 'odd', 'knuckles'); ok(g.entryMoney === 0 && C.saveData(g).money === keeps, `${area}: bought mid-street with 55 coins (20 from before): the street's starting purse is ${g.entryMoney}, never negative, the save keeps ${C.saveData(g).money} (${why})`); }
console.log(bad ? 'FAIL: ' + bad : 'ok   all save-safety cases pass'); process.exit(bad ? 1 : 0);
