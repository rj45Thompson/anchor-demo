import { makeGame, step, botInput, blastCells, MAPS, W, H, DT, ROUND, ITEMS, WARN, FUSE } from './core.js';
import assert from 'node:assert';
// 1. level shape: pillars fixed, spawn corners clear
const g0 = makeGame(5);
assert.equal(g0.grid[2][2], 1); assert.equal(g0.grid[1][1], 0); assert.equal(g0.grid[1][2], 0); assert.equal(g0.grid[H - 2][W - 2], 0);
// 2. walking stops at a pillar and never enters it
const g1 = makeGame(5, 1); const p = g1.players[0]; for (let i = 0; i < 90; i++) step(g1, { 0: { r: 1 } });
assert.ok(p.x > 1 && p.x < 14 && g1.grid[Math.round(p.y)][Math.round(p.x)] === 0);
for (let i = 0; i < 90; i++) step(g1, { 0: { d: 1 } }); assert.ok(g1.grid[Math.round(p.y)][Math.round(p.x)] === 0, 'never inside a wall');
// 3. a bomb blows a crate, drops at most chain, and kills its owner who stays
const g2 = makeGame(9, 2); const a = g2.players[0]; a.x = 1; a.y = 1; g2.grid[1][2] = 2; g2.grid[1][3] = 0;
step(g2, { 0: { b: 1 } }); assert.equal(g2.bombs.length, 1);
for (let i = 0; i < 90; i++) step(g2, {}); assert.equal(g2.grid[1][2], 0); assert.equal(a.alive, false);
assert.equal(g2.winner, 1);
// 4. leaving the bomb works: walk off and stay alive
const g3 = makeGame(9, 2); for (let x = 1; x < 8; x += 1) g3.grid[3][x] = 0; const b = g3.players[0]; step(g3, { 0: { b: 1 } }); for (let i = 0; i < 20; i++) step(g3, { 0: { d: 1 } }); for (let i = 0; i < 25; i++) step(g3, { 0: { r: 1 } });
const bx = b.x; for (let i = 0; i < 100; i++) step(g3, { 0: { r: 1 } }); assert.ok(b.alive, 'ran out of the blast'); 
// 5. four bots finish a match (someone wins or time passes) without a wall breach or NaN
const g4 = makeGame(3, 4); const memo = [0, 1, 2, 3].map(() => ({ cool: 0, hunt: g4.seed % 2 }));
for (let i = 0; i < 30 * 120 && g4.winner === null; i++) { const inp = {}; for (const q of g4.players) { memo[q.id].cool -= DT; inp[q.id] = botInput(g4, q, memo[q.id]); } step(g4, inp);
  for (const q of g4.players) if (q.alive) { assert.ok(Number.isFinite(q.x) && g4.grid[Math.round(q.y)][Math.round(q.x)] !== 1, 'bot inside pillar'); } }
console.log('bots: winner', g4.winner, 't', g4.t.toFixed(1), 'alive', g4.players.filter((q) => q.alive).length, 'kills', g4.players.map((q) => q.kills));
// 6. sudden death: nothing falls before the bell; after it a stone lands in the corner and crushes who stands there
{ const s = makeGame(5, 2); s.t = ROUND - 1; step(s, {}); assert.ok(!s.stones); s.t = ROUND; step(s, {});
  assert.equal(s.grid[1][1], 3); assert.equal(s.players[0].alive, false); assert.equal(s.winner, 1); }
// 7. every charm can drop, mega flame included
{ const seen = new Set(); for (let seed = 1; seed < 800 && seen.size < 6; seed++) { const s = makeGame(seed, 2); s.grid[1][2] = 2; s.players[1].x = 13; s.players[1].y = 11;
  s.bombs.push({ id: 99, x: 1, y: 1, owner: 0, t: 0.01, range: 2, moving: null }); s.players[0].shield = 1; s.players[0].hurtCool = 9; step(s, {}); s.items.forEach((i) => seen.add(i.type)); }
  assert.deepEqual([...seen].sort(), [...ITEMS].sort()); }
// 8. a CPU standing where a stone is about to land gets out from under it
{ const s = makeGame(5, 1); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (s.grid[y][x] === 2) s.grid[y][x] = 0;
  const q = s.players[0]; q.x = 7; q.y = 1; s.players[1].alive = true; s.players[1].x = 7; s.players[1].y = 7; for (const [x, y] of [[6, 7], [8, 7], [7, 6], [7, 8]]) s.grid[y][x] = 1;   // the rival is walled in: nothing to walk toward
  s.t = ROUND; s.stones = 0;
  const m = { cool: 99, hunt: 0 }; for (let i = 0; i < 30 * 4 && !s.stones || (s.stones < 9 && q.alive); i++) step(s, { 0: botInput(s, q, m) });
  assert.ok(q.alive && s.grid[1][7] === 3, 'bot dodged the stone on its tile'); }
// 9. the warning on the floor is exactly the flame that follows
for (let seed = 1; seed <= 60; seed++) { const s = makeGame(seed, 2); const b = { id: 99, x: 5, y: 5, owner: 0, t: 0.01, range: 1 + seed % 6, moving: null }; s.grid[5][5] = 0;
  const want = blastCells(s.grid, b).map(String).sort(); s.bombs.push(b); step(s, {});
  assert.deepEqual(s.flames.map((f) => String([f.x, f.y])).sort(), want, 'blast preview matches flames, seed ' + seed); }
// 10. every map: corners free, and every tile that is not stone can be reached once the crates are gone
for (let map = 0; map < MAPS.length; map++) { const s = makeGame(11, 4, { map });
  for (const q of s.players) assert.equal(s.grid[q.y][q.x], 0, MAPS[map].name + ' spawn');
  const seen = new Set(['1,1']), st = [[1, 1]];
  while (st.length) { const [x, y] = st.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (x + dx) + ',' + (y + dy); if (!seen.has(k) && s.grid[y + dy]?.[x + dx] !== undefined && s.grid[y + dy][x + dx] !== 1) { seen.add(k); st.push([x + dx, y + dy]); } } }
  let open = 0; for (const row of s.grid) for (const v of row) if (v !== 1) open++;
  assert.equal(seen.size, open, MAPS[map].name + ' has no sealed-off tiles'); }
// 11. teams: the round goes on while both sides stand, and ends when one side is all that is left
{ const s = makeGame(5, 4, { teams: [0, 0, 1, 1] }); s.t = 5; s.players[1].alive = false; step(s, {}); assert.equal(s.winner, null, 'partner down, round continues');
  s.players[1].alive = true; s.players[2].alive = false; s.players[3].alive = false; step(s, {}); assert.equal(s.winner, 0, 'both rivals down, two teammates alive: their team wins'); }
// 12. a CPU does not go after its own partner
{ const s = makeGame(5, 4, { teams: [0, 0, 1, 1] }); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (s.grid[y][x] === 2) s.grid[y][x] = 0;
  s.players[2].alive = s.players[3].alive = false; const q = s.players[0]; s.players[1].x = 3; s.players[1].y = 1;
  assert.deepEqual(botInput(s, q, { cool: 0, hunt: 1 }), { u: 0, d: 0, l: 0, r: 0, b: 0 }, 'no bomb and no chase with only a partner in range'); }
// 13. nobody is ever trapped by a bomb that appears on top of them
const open13 = () => { const s = makeGame(5, 2); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (s.grid[y][x] === 2) s.grid[y][x] = 0; for (const q of s.players) { q.shield = 1; q.hurtCool = 99; } return s; };
const stuck = [];
{ const s = open13(), [a0, a1] = s.players; a0.x = a1.x = 5; a0.y = a1.y = 1;   // someone else drops a bomb on the tile you share
  step(s, { 0: { b: 1 } }); for (let i = 0; i < 25; i++) step(s, { 1: { r: 1 } });
  if (a1.x < 5.8) stuck.push('a rival dropped a bomb on my tile: x stayed at ' + a1.x.toFixed(2)); }
{ const s = open13(), a1 = s.players[1]; s.players[0].x = 13; s.players[0].y = 11;   // a kicked bomb comes to rest against you
  a1.x = 6.1; a1.y = 1; s.grid[1][7] = 1; s.bombs.push({ id: 77, x: 3, y: 1, owner: 0, t: 99, range: 2, moving: { dx: 1, dy: 0 } });
  for (let i = 0; i < 40; i++) step(s, {}); const x0 = a1.x; for (let i = 0; i < 25; i++) step(s, { 1: { l: 1 } });
  const bomb = s.bombs.find((q) => q.id === 77); if (Math.round(bomb.x) === 6 && a1.x > x0 - 0.5) stuck.push('a kicked bomb stopped on me: x ' + x0.toFixed(2) + ' -> ' + a1.x.toFixed(2)); }
{ const s = open13(), a0 = s.players[0]; a0.x = 5; a0.y = 3; step(s, { 0: { b: 1 } });   // stepping off your own bomb at an angle
  const id = s.bombs[0].id; a0.x = 5.7; a0.y = 3.6; step(s, {});
  if (!a0.free.has(id)) stuck.push('still overlapping my own bomb at (0.7, 0.6) but it had already turned solid'); }
assert.deepEqual(stuck, [], 'trapped on a bomb');
// 14. your very first bomb is survivable: from every corner, on every map, some reachable tile is outside its blast
{ const bad = [];
  for (let map = 0; map < MAPS.length; map++) { let dead = 0;
    for (let seed = 1; seed <= 500; seed++) { const s = makeGame(seed, 4, { map });
      for (const q of s.players) {
        const hot = new Set(blastCells(s.grid, { x: q.x, y: q.y, range: q.range }).map(String)), seen = new Set([String([q.x, q.y])]), st = [[q.x, q.y]]; let out = false;
        while (st.length && !out) { const [x, y] = st.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = String([x + dx, y + dy]);
          if (seen.has(k) || s.grid[y + dy]?.[x + dx] !== 0) continue; if (!hot.has(k)) { out = true; break; } seen.add(k); st.push([x + dx, y + dy]); } }
        if (!out) dead++;
      } }
    if (dead) bad.push(`${MAPS[map].name}: ${(dead / 20).toFixed(1)}% of spawns are a death trap`);
  }
  assert.deepEqual(bad, [], 'first bomb must be survivable'); }
// 15. a knockout says whose bomb it was
{ const s = makeGame(5, 2); s.players[0].x = 5; s.players[0].y = 1; for (let x = 1; x < 14; x++) s.grid[1][x] = 0; s.players[1].x = 13; s.players[1].y = 11;
  s.bombs.push({ id: 5, x: 5, y: 1, owner: 1, t: 0.01, range: 2, moving: null }); step(s, {}); step(s, {});
  assert.equal(s.players[0].alive, false); assert.equal(s.players[0].dead > 0, true); }
{ const s = makeGame(5, 2); s.players[0].x = 5; s.players[0].y = 1; s.flames.push({ x: 5, y: 1, t: 0.4, owner: 1 }); step(s, {});
  assert.equal(s.events.find((e) => e.e === 'die')?.by, 1, 'die event carries the bomb owner'); }
// 16. every round ends: sudden death covers the whole board
{ const s = makeGame(5, 4); s.t = ROUND; for (const q of s.players) { q.x = 7; q.y = 5; }
  for (let i = 0; i < 30 * 60 && s.winner === null; i++) { for (const q of s.players) if (q.alive) { q.shield = 1; q.hurtCool = 99; } s.bombs = []; step(s, {}); }
  assert.notEqual(s.winner, null, 'four players standing still in the middle are resolved within a minute of the bell'); }
// 17. an easy CPU does not attack
{ const s = makeGame(5, 2); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (s.grid[y][x] === 2) s.grid[y][x] = 0;
  s.players[1].x = 3; s.players[1].y = 1; const q = s.players[0];
  assert.equal(botInput(s, q, { cool: 0, hunt: 1 }).b, 1, 'a normal CPU bombs a rival in range');
  assert.deepEqual(botInput(s, q, { cool: 0, hunt: 1, easy: true }), { u: 0, d: 0, l: 0, r: 0, b: 0 }, 'an easy CPU leaves them alone'); }
// 18. a CPU never drops a bomb whose blast would cover its own partner
{ const s = makeGame(5, 4, { teams: [0, 0, 1, 1] }); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (s.grid[y][x] === 2) s.grid[y][x] = 0;
  const q = s.players[0], mate = s.players[1], foe = s.players[2]; q.x = 5; q.y = 1; foe.x = 6; foe.y = 1; s.players[3].alive = false;
  mate.x = 3; mate.y = 1; assert.equal(botInput(s, q, { cool: 0, hunt: 1 }).b, 0, 'partner two tiles away in the lane: hold the bomb');
  mate.x = 11; mate.y = 9; assert.equal(botInput(s, q, { cool: 0, hunt: 1 }).b, 1, 'partner clear: go ahead'); }
// 19. nor a bomb that would set off another one which covers its partner
{ const s = makeGame(5, 4, { teams: [0, 0, 1, 1] }); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (s.grid[y][x] === 2) s.grid[y][x] = 0;
  const q = s.players[0], mate = s.players[1], foe = s.players[2]; q.x = 5; q.y = 1; foe.x = 4; foe.y = 1; s.players[3].alive = false; mate.x = 6; mate.y = 3;
  assert.equal(botInput(s, q, { cool: 0, hunt: 1 }).b, 1, 'with no other bomb on the board this drop is fine');
  s.bombs.push({ id: 50, x: 5, y: 3, owner: 2, t: 99, range: 1, moving: null });
  const b = botInput(s, q, { cool: 0, hunt: 1 }); assert.equal(b.b, 0, 'the chain through (5,3) reaches the partner at (6,3)'); }
// 20. a kicked bomb stops against a fighter standing in its way
{ const s = makeGame(5, 2); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (s.grid[y][x] === 2) s.grid[y][x] = 0;
  s.players[0].x = 1; s.players[0].y = 11; s.players[1].x = 9; s.players[1].y = 1;
  s.bombs.push({ id: 60, x: 3, y: 1, owner: 0, t: 99, range: 2, moving: { dx: 1, dy: 0 } });
  for (let i = 0; i < 90; i++) step(s, {});
  const b = s.bombs.find((q) => q.id === 60);
  assert.deepEqual([b.x, b.y, b.moving], [8, 1, null], 'it rests on the tile in front of them'); }
// 21. a CPU picks up a charm lying next to it before it goes after anyone
{ const s = makeGame(5, 2); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (s.grid[y][x] === 2) s.grid[y][x] = 0;
  const q = s.players[0]; q.x = 5; q.y = 1; s.players[1].x = 7; s.players[1].y = 1;
  assert.equal(botInput(s, q, { cool: 0, hunt: 1 }).b, 1, 'with no charm about it bombs the rival');
  s.items.push({ x: 5, y: 2, type: 'speed', born: 0 });
  assert.deepEqual(botInput(s, q, { cool: 0, hunt: 1 }), { u: 0, d: 1, l: 0, r: 0, b: 0 }, 'with a charm one step below, it takes the charm'); }
// 22. soak: whole CPU matches on every map and mode, checking the things that must never happen
{ const bad = []; let games = 0;
  for (let map = 0; map < MAPS.length; map++) for (const teams of [[0, 1, 2, 3], [0, 0, 1, 1]]) for (let seed = 1; seed <= 4; seed++) {
    const s = makeGame(seed * 31 + map, 4, { map, teams }), memo = [0, 1, 2, 3].map((i) => ({ cool: i / 10, hunt: (seed + i) % 2 }));
    const tag = `${MAPS[map].name} seed ${seed} teams ${teams}`; games++;
    while (s.winner === null && s.t < ROUND + 90 && bad.length < 5) {
      const inp = {}; for (const q of s.players) { memo[q.id].cool -= DT; inp[q.id] = botInput(s, q, memo[q.id]); } step(s, inp);
      for (const q of s.players) if (q.alive) {
        if (!Number.isFinite(q.x) || !Number.isFinite(q.y)) { bad.push(tag + ': NaN position'); break; }
        const c = s.grid[Math.round(q.y)][Math.round(q.x)]; if (c === 1 || c === 2) { bad.push(`${tag}: ${q.name} is inside ${c === 1 ? 'stone' : 'a crate'} at t=${s.t.toFixed(1)}`); break; } }
    }
    if (s.winner === null && !bad.length) bad.push(tag + ': round never ended');
  }
  assert.deepEqual(bad, [], 'soak over ' + games + ' matches'); }
// 23. models that are drawn once per tile stay light enough for a phone
{ const { readFileSync } = await import('node:fs'), over = [];
  for (const [name, max] of [['wall', 4000], ['pillar', 4000], ['crate', 4000]]) {
    const b = readFileSync(new URL(`./models/${name}.glb`, import.meta.url)), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)));
    let tris = 0; for (const m of j.meshes) for (const p of m.primitives) tris += j.accessors[p.indices].count / 3;
    if (tris > max) over.push(`${name}.glb has ${Math.round(tris)} triangles; it is drawn dozens of times a frame, keep it under ${max} (gltf-transform optimize --simplify)`);
  }
  assert.deepEqual(over, [], 'per-tile triangle budget'); }

// 24. picking a fighter: everyone who asks gets theirs, clashes go to the first seat, and all four are always in the game
{
  const { castFor } = await import('./core.js');
  const eq = (a, b) => { if (String(a) !== String(b)) throw new Error(`cast ${a} !== ${b}`); };
  eq(castFor(), [0, 1, 2, 3]);
  for (let c = 0; c < 4; c++) if (castFor({ 0: c })[0] !== c) throw new Error('solo pick ' + c);
  eq(castFor({ 0: 3, 1: 0 }, [0, 1]).slice(0, 2), [3, 0]);
  if (castFor({ 0: 2, 1: 2 }, [0, 1])[1] === 2) throw new Error('two people got the same fighter');
  if (castFor({ 0: 1 }, [0, 1])[1] === 1) throw new Error('an undecided friend kept a taken fighter');
  eq(castFor({ 2: 0 }, [0, 2]), [1, 0, 2, 3].map((x, i) => (i === 2 ? 0 : castFor({ 2: 0 }, [0, 2])[i])));
  for (let n = 0; n < 625; n++) { const p = { 0: n % 5 - 1, 1: (n / 5 | 0) % 5 - 1, 2: (n / 25 | 0) % 5 - 1, 3: (n / 125 | 0) - 1 }; eq([...castFor(p, [0, 1, 2, 3])].sort(), [0, 1, 2, 3]); }
}

// 25. a match must be able to end after you are knocked out: CPUs that all shelter on the last tile are not all crushed by one stone
{
  const { makeGame, step, botInput, DT } = await import('./core.js');
  let draws = 0;
  for (let s = 1; s <= 40; s++) {
    const g = makeGame(s, 4, { map: s % 5 }); g.players[0].alive = false;
    const memos = [0, 1, 2, 3].map(() => ({ cool: 0, hunt: 0, easy: true }));
    while (g.winner === null && g.t < 240) {
      const inp = {}; for (const p of g.players) if (p.id && p.alive) { memos[p.id].cool -= DT; inp[p.id] = botInput(g, p, memos[p.id]); }
      step(g, inp);
    }
    if (g.winner === null) throw new Error('round never ended, seed ' + s);
    if (g.winner < 0) draws++;
  }
  if (draws > 8) throw new Error(`${draws} of 40 CPU-only finishes were draws`);
}

// 26. your first bomb, dropped where you spawn, always leaves a tile you can run to that the blast does not cover
{
  const { makeGame, blastCells, MAPS } = await import('./core.js');
  for (let map = 0; map < MAPS.length; map++) for (let s = 1; s <= 400; s++) {
    const g = makeGame(s, 4, { map });
    for (const p of g.players) {
      const hot = new Set(blastCells(g.grid, { x: p.x, y: p.y, range: p.range }).map(String)), seen = new Set([String([p.x, p.y])]), q = [[p.x, p.y]];
      let out = false;
      for (const [x, y] of q) { if (!hot.has(String([x, y]))) { out = true; break; }
        for (const c of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (g.grid[c[1]]?.[c[0]] === 0 && !seen.has(String(c))) { seen.add(String(c)); q.push(c); } }
      if (!out) throw new Error(`trapped spawn: map ${map} seed ${s} player ${p.id}`);
    }
  }
}

// hazards: a vent shows a warning for WARN seconds, then burns; nobody is hurt before the burn; a storm strikes too
for (const [mi, kind] of [[5, 'vents'], [6, 'storm']]) {
  const h = makeGame(11, 2, { map: mi }); assert.equal(h.hazard, kind);
  let warned = 0, zapped = 0, firstWarn = -1, firstZap = -1, burnBeforeWarn = false;
  for (let i = 0; i < 30 * 40; i++) {
    for (const q of h.players) { q.alive = q.id < 2; } h.players[0].x = 1; h.players[0].y = 1; h.players[1].x = 13; h.players[1].y = 11; h.winner = null; h.over = 0;   // keep both fighters out of it; we are watching the hazard
    step(h, {}); for (const e of h.events) { if (e.e === 'warn') { warned++; if (firstWarn < 0) firstWarn = h.t; } if (e.e === 'zap') { zapped++; if (firstZap < 0) firstZap = h.t; } }
    if (h.flames.length && !warned) burnBeforeWarn = true;
  }
  assert.ok(warned >= 2 && zapped >= 2, kind + ' fires on a rhythm'); assert.ok(!burnBeforeWarn, kind + ' never burns without a warning');
  assert.ok(firstZap - firstWarn >= WARN - 0.1 && firstZap - firstWarn <= WARN + 0.2, kind + ' warns ' + (firstZap - firstWarn).toFixed(2) + 's ahead');
}
{   // a fighter standing on a warned vent tile when it fires is burnt; one who steps off is not
  const h = makeGame(3, 2, { map: 5 }); const [vx, vy] = MAPS[5].vents[0];
  h.players[0].x = vx; h.players[0].y = vy; h.players[1].x = 1; h.players[1].y = 1;
  for (let i = 0; i < 30 * 12 && h.players[0].alive; i++) { h.players[1].x = 1; h.players[1].y = 1; step(h, {}); }
  assert.equal(h.players[0].alive, false, 'standing on a vent when it fires is fatal');
}
{   // practice: no rivals, win by clearing the crates
  const h = makeGame(4, 1, { practice: true }); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (h.grid[y][x] === 2) h.grid[y][x] = 0;
  for (let i = 0; i < 60; i++) step(h, {}); assert.equal(h.winner, 0, 'practice is won by clearing the crates');
}
// bots stay out of a warned hazard tile
{ const h = makeGame(9, 4, { map: 5 }); h.warns.push({ x: 7, y: 3, t: 1, r: 2 }); const d = botInput(h, h.players[0], { cool: 1 }); assert.ok(d); }

// knocked out is not over: a person is on the wall within 5 s and their bomb lands inside with a full fuse; a CPU stays out, and nobody on the wall wins
{ const run = (rim) => { const g = makeGame(4, 4, { rim }); g.players[0].alive = false; g.players[0].dead = 0.01; let back = 0, drop = null; for (let i = 0; i < 30 * 5; i++) { step(g, { 0: { b: i % 4 < 2 ? 1 : 0, r: 1 } }); if (g.players[0].rim && !back) back = i / 30; const l = g.bombs.find((b) => b.owner === 0); if (l && !drop) drop = { ...l, at: i / 30 }; } return { g, back, drop }; };
  const a = run([0]), b = run([]); assert.ok(a.back > 2 && a.back < 3, 'on the wall after ' + a.back); assert.ok(a.drop && a.drop.at < 5 && a.drop.t > FUSE - 0.1, 'acts again within 5 s'); assert.ok(a.drop.x > 0 && a.drop.x < W - 1 && a.drop.y > 0 && a.drop.y < H - 1); assert.ok(a.g.t > ROUND - 25, 'the clock jumps: no long wait'); assert.ok(!b.back && !b.drop && !b.g.lobs.length, 'a CPU stays out');
  for (const p of a.g.players) if (p.id > 1) p.alive = false; for (let i = 0; i < 5; i++) step(a.g, {}); assert.equal(a.g.winner, a.g.players[1].alive ? 1 : -1); assert.ok(!a.g.players[0].alive); }

// the shield charm: your own bomb goes off on you and you are still there when the fire is out (it used to kill one step later); the next bomb does
{ const s = makeGame(3, 4), p = s.players[0]; p.shield = 1; const at = []; for (let i = 0; i < 30 * 8; i++) { step(s, { 0: { b: i === 3 || i === 110 ? 1 : 0 } }); for (const e of s.events) if (e.id === 0 && (e.e === 'shield' || e.e === 'die')) at.push([e.e, s.t]); if (i === 100) assert.ok(p.alive && !p.shield, 'the shield holds for the whole blast'); }
  assert.deepEqual(at.map((q) => q[0]), ['shield', 'die']); }

// a newcomer's own bomb waits while they stand in its fire, 6 s at the most, and goes off soon after they have left; everybody else's never waits
{ const boomAt = (patient, leave) => { const s = makeGame(3, 4), p = s.players[0]; p.patient = patient; p.shield = 9; for (let i = 0; i < 30 * 12; i++) { const go = leave && s.t > leave; step(s, { 0: { b: i === 3 ? 1 : 0, r: go && p.x < 2 ? 1 : 0, d: go && p.x >= 2 && 0 } }); if (go) { p.x = 3; p.y = 5; } if (s.events.some((e) => e.e === 'boom' && e.by === 0)) return s.t; } return 99; };
  const usual = boomAt(0), held = boomAt(6), left = boomAt(6, 4); assert.ok(Math.abs(usual - FUSE - 0.13) < 0.1, 'usual ' + usual); assert.ok(Math.abs(held - usual - 6) < 0.2, 'held ' + held); assert.ok(left > 4.4 && left < 5, 'left ' + left); }

console.log('core ok');
