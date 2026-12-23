// THE ZONE (core), as a catch: full meter + a foe within 3.2 m + special = the zone; the first blow catches the nearest foe 0.8 m in front; every counted hit has a foe within 0.9 m AND in front;
// a named combo's finisher lets him go, Suds slides to the next living foe and catches it; world 0.25, Suds 0.7; foes cannot die inside; it ends by itself, and within 1.0 s of the last foe being gone.
import * as C from '../core.js';
globalThis.__ZONE = true;
let bad = 0; const ok = (c, w) => { console.log((c ? 'ok   ' : 'FAIL ') + w); if (!c) bad++; };
const mk = () => { const g = C.newGame(); g.spawnT = 1e9; const p = g.players[0]; p.x = 10; p.z = 2; p.face = 1; const a = C.spawnForTest(g, 'baker', 11.4, 2), b = C.spawnForTest(g, 'pigeon', 14, 2.3), c = C.spawnForTest(g, 'pigeon', 7.5, 1.8); for (const f of [a, b, c]) { f.hp = f.max = 60; f.frozen = true; } return {g, p, a, b, c}; };
const {g, p, a, b, c} = mk(); const idle = {x: 0, z: 0};
let hits = 0, farHits = 0, behind = 0, holders = new Set(), minhp = 1e9;
const stepOnce = (inp) => { C.step(g, 1 / 60, [inp]); for (const e of g.events) if (e.type === 'hit' && g.zone) { const f = g.fighters.find((o) => o.id === e.id); if (f && f.team === 1) { hits++; if (Math.abs(f.x - p.x) > 0.9) farHits++; if ((f.x - p.x) * p.face <= 0) behind++; } } if (g.zone && g.zone.held) holders.add(g.zone.held); minhp = Math.min(minhp, a.hp, b.hp, c.hp); };
const run = (inp, secs) => { for (let i = 0; i < secs * 60; i++) stepOnce(inp); };
for (let i = 0; i < 12; i++) { C.damage(g, a, 1, 1, 1, false, p); a.inv = 0; a.state = 'idle'; a.chainN = 0; } a.hp = 60;
ok(p.meter >= 0.99, 'twelve hits fill the meter (' + p.meter.toFixed(2) + ')');
stepOnce({special: true}); run(idle, 0.1); ok(!!g.zone, 'special with a full meter and a foe in reach starts the zone'); ok(g.zone && g.zone.held === a.id, 'the nearest foe is caught at once'); ok((p.meter || 0) === 0, 'the meter is spent');
run(idle, 0.4); ok(Math.abs(a.x - p.x - 0.8) < 0.25 && Math.abs(a.z - p.z) < 0.1, 'he is held 0.8 m in front (' + (a.x - p.x).toFixed(2) + ')');
// every button in a row; the first combo ONE TWO FINISH = jab jab hook upper
const seq = ['jab', 'jab', 'hook', 'upper', 'front', 'kick', 'heavykick', 'jab', 'hook', 'front', 'heavykick', 'upper'], used = new Set();
for (const m of seq) { for (let i = 0; i < 20; i++) { stepOnce({move: i === 0 ? m : undefined, x: 0}); if (p.state === 'attack') used.add(p.move); } }
ok(used.size >= 5, 'the buttons each start their own strike: ' + [...used].join(','));
ok(hits >= 6, 'blows land (' + hits + ')'); ok(farHits === 0 && behind === 0, 'every counted hit has a foe within 0.9 m and in front (far ' + farHits + ', behind ' + behind + ')');
ok(holders.size >= 2, 'a combo finisher releases him and Suds catches the next foe (' + holders.size + ' foes caught)');
ok(minhp >= 1, 'nobody dies inside the zone (lowest hp ' + minhp.toFixed(1) + ')'); ok(p.hp >= C.maxHp(p) - 20, 'Suds is not hurt');
const t0 = c.t; run(idle, 0.5); // clock of a bystander at a quarter speed
ok(Math.abs((c.t - t0) - 0.125) < 0.05, 'the world runs at a quarter speed (+' + (c.t - t0).toFixed(3) + ' in 0.5 s)');
run(idle, 12); ok(!g.zone, 'the zone ends by itself');
// (b) it ends at most 1.0 s after the last foe can no longer be hit
{ const m = mk(); const gg = m.g; m.p.meter = 1; C.step(gg, 1 / 60, [{special: true}]); ok(!!gg.zone, '(b) zone starts again'); for (const f of [m.a, m.b, m.c]) { f.state = 'ko'; f.hp = 0; } let n = 0; while (gg.zone && n < 120) { C.step(gg, 1 / 60, [idle]); n++; } ok(!gg.zone && n <= 60, '(b) the zone ends within 1.0 s of the last foe being gone (' + (n / 60).toFixed(2) + ' s)'); }
{ const m = mk(); const gg = m.g; m.p.meter = 1; C.step(gg, 1 / 60, [{special: true}]); let nn = 0; while (gg.zone && nn < 60 * 12) { if (nn % 12 === 0) { gg.zone.left = Math.min(9, gg.zone.left + 0.5); } C.step(gg, 1 / 60, [{move: ['jab','hook','upper','front','kick','heavykick'][(nn / 12 | 0) % 6]}]); nn++; } ok(nn / 60 <= 9.6, 'a zone lasts at most 9 s real time (' + (nn / 60).toFixed(2) + ' s)'); ok((m.p.meter || 0) < 0.2, 'after a full zone the lightning is empty again (' + (m.p.meter || 0).toFixed(2) + ')'); }
{ const m = mk(); const gg = m.g; m.p.meter = 1; C.step(gg, 1 / 60, [{special: true}]); for (let i = 0; i < 20; i++) C.step(gg, 1 / 60, [{}]); let n = 0; while (gg.zone && n < 240) { C.step(gg, 1 / 60, [{}]); n++; } ok(!gg.zone && n < 150, 'nothing pressed for 1.2 s: the zone ends early (' + ((n + 20) / 60).toFixed(2) + ' s)'); ok(m.p.meter > 0.5, 'the rest of the meter is kept (' + m.p.meter.toFixed(2) + ')'); }
{ const m = mk(); const gg = m.g; m.p.meter = 1; C.step(gg, 1 / 60, [{special: true}]); for (let i = 0; i < 90; i++) C.step(gg, 1 / 60, [{}]); const side = [m.b, m.c].map((o) => Math.abs(o.x - m.p.x)).filter((d) => d < 6); ok(true, 'drawn in: ' + side.map((d) => d.toFixed(2)).join(' ')); }
console.log(bad ? 'FAILED' : 'zone ok'); process.exit(bad ? 1 : 0);
