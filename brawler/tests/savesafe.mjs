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
// 3. mid-street: purse of the street's beginning, start of the street, twice in a row equal
{ const g = fresh(); C.enterArea(g, 'spin'); g.money = 10; C.enterArea(g, 'market', 14); const start = g.money; g.money = start + 55; g.spawned = 1; C.spawnForTest(g, 'pigeon', 18, 2);
  const d1 = C.saveData(g); ok(d1.money === start && d1.x === null, `mid-street save keeps the purse the street began with (${d1.money} of ${g.money}) and no x (the street starts over)`);
  const g2 = fresh(); C.loadData(g2, d1); g2.money += 40; const d2 = C.saveData(g2); const g3 = fresh(); C.loadData(g3, d2); ok(g3.money === start, `reload mid-fight twice in a row: purse equal (${g3.money} = ${start}): no coin farming by reloading`);
  // the street cleared: the real purse and x
  g.fighters.filter((f) => f.team === 1).forEach((f) => { f.state = 'ko'; f.hp = 0; }); g.spawned = C.AREAS.market.total; if (C.AREAS.market.boss) g.beaten.push(C.AREAS.market.boss); const d3 = C.saveData(g); ok(d3.money === g.money && Number.isFinite(d3.x), `cleared street: the real purse (${d3.money}) and x ${d3.x} are saved`); }
// 4. a shop or a street without a gang is always "cleared"
{ const g = fresh(); C.enterArea(g, 'oddshop', 2); g.money = 33; ok(C.saveData(g).money === 33, 'in the shop the purse is saved as it is'); }
// 5. buy mid-street, reload twice: purse + gear worth the same or less, never more
{ const g = fresh(); C.enterArea(g, 'spin'); g.money = 10; C.enterArea(g, 'market', 14); g.money = 10 + 40; g.spawned = 1; C.spawnForTest(g, 'pigeon', 18, 2); const before = g.money;
  C.enterArea(g, 'oddshop', 2); /* the shop: the street's own purse is the purse of now */ const price = 30; C.buy(g, g.players[0], 'odd', 'knuckles'); const after = g.money; const d1 = C.saveData(g);
  const h = fresh(); C.loadData(h, d1); const d2 = C.saveData(h); const k = fresh(); C.loadData(k, d2);
  ok(after === before - price && h.money <= after && k.money === h.money, `buy in the shop (${before} -> ${after}), reload twice: the purse is ${h.money} then ${k.money}, never above what is left (${after})`); ok(h.players[0].gear.includes('knuckles') && k.players[0].gear.includes('knuckles'), 'the knuckles stay'); }
{ const g = fresh(); C.enterArea(g, 'market', 14); g.money = 55; g.entryMoney = 20; g.spawned = 1; C.spawnForTest(g, 'pigeon', 18, 2); C.buy(g, g.players[0], 'odd', 'knuckles'); ok(g.entryMoney === 0 && C.saveData(g).money === 0, `bought mid-street with 55 coins (20 from before): the street's starting purse is ${g.entryMoney} afterwards, never negative, the save keeps ${C.saveData(g).money}`); }
console.log(bad ? 'FAIL: ' + bad : 'ok   all save-safety cases pass'); process.exit(bad ? 1 : 0);
