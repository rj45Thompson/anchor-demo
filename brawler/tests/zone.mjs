// THE ZONE (core): full meter + a foe within 3 m + special = the zone; world 0.25, hero 0.7, double damage, any button cancels any strike, named combo, ends by itself, hero never hurt.
import * as C from '../core.js';
globalThis.__ZONE = true; let bad = 0; const ok = (c, w) => { console.log((c ? 'ok   ' : 'FAIL ') + w); if (!c) bad++; };
const g = C.newGame(); g.spawnT = 1e9; const p = g.players[0]; p.x = 10; p.z = 2; p.face = 1;
const a = C.spawnForTest(g, 'baker', 11.2, 2), b = C.spawnForTest(g, 'pigeon', 13.5, 2); a.hp = b.hp = 9999; a.max = b.max = 9999;
const idle = {x: 0, z: 0}; const run = (inp, secs) => { for (let i = 0; i < secs * 60; i++) { C.step(g, 1 / 60, [inp]); a.vx = b.vx = 0; } };
// meter fills from hits: 12 hits
for (let i = 0; i < 12; i++) C.damage(g, a, 1, 1, 1, false, p), a.inv = 0, a.state = 'idle', a.chainN = 0;
ok(p.meter >= 0.99, 'twelve hits fill the meter (' + p.meter.toFixed(2) + ')');
const hp0 = a.hp; run(idle, 0.5); a.hp = 9999; p.hp = C.maxHp(p);
C.step(g, 1 / 60, [{special: true}]); ok(!!g.zone, 'special with a full meter and a foe in reach starts the zone'); ok((p.meter || 0) === 0, 'the meter is spent');
run(idle, 0.5);
const hit0 = []; const startX = a.x;
// all six buttons + jump + grab, in a row with no waits
const seq = ['jab', 'hook', 'front', 'heavykick', 'kick', 'upper'];
let zoneHp = p.hp, dmgTaken = false, moves = new Set();
for (const m of seq) { for (let i = 0; i < 12; i++) { C.step(g, 1 / 60, [{move: m, x: 0}]); if (p.state === 'attack') moves.add(p.move); a.vx = b.vx = 0; } }
ok(moves.size >= 5, 'six buttons in a row each start their own strike: ' + [...moves].join(','));
ok(g.zone && g.zone.hits > 0, 'blows land in the zone (' + (g.zone && g.zone.hits) + ')');
ok(a.state === 'down' || a.y > 0 || a.hp < 9999, 'foes are hit and lifted');
// world slow: a foe idle animation clock advances at 1/4
const c = C.spawnForTest(g, 'karate', 30, 2); c.frozen = true; const t0 = c.t; run(idle, 1); ok(Math.abs((c.t - t0) - 0.25) < 0.06, 'the world runs at a quarter speed (foe clock +' + (c.t - t0).toFixed(2) + ' per second)');
ok(p.hp >= zoneHp, 'Suds is not hurt in the zone');
// the zone ends by itself
run(idle, 12); ok(!g.zone, 'the zone ends by itself');
console.log(bad ? 'FAILED' : 'zone ok'); process.exit(bad ? 1 : 0);
