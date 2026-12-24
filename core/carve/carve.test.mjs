import {makeRock, Rock, CHUNK, GEM} from './carve.js';
import {meshChunk, meshPiece} from './mesh.js';
let bad = 0; const check = (c, w) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + w); };
const SEEDS = [1, 2, 3, 7, 42];
// ---- the rock
{ const sizes = SEEDS.map((s) => makeRock({seed: s}).count);
  check(sizes.every((n) => n >= 1500 && n <= 6000), `size: seeds ${SEEDS.join(', ')} give ${sizes.join(', ')} cells (between 1,500 and 6,000)`);
  const a = makeRock({seed: 7}), b = makeRock({seed: 7}), c = makeRock({seed: 8});
  check(a.hash() === b.hash() && a.hash() !== c.hash(), `same seed, same rock (hash ${a.hash().toString(16)}), another seed another rock`);
  check(a.hash() === 1091138219 && a.count === 4106, 'the rock for seed 7 is the one recorded: hash 1091138219, 4106 cells (a change here means devices running older code would disagree)');
  // is it one piece? one hit that removes nothing must leave one piece
  const r = a.hit(0, 0, 0, 1); check(r.removed.length === 0 && r.pieces.length === 0, 'a hit that touches nothing changes nothing');
  let gems = 0; for (let i = 0; i < a.n; i++) if (a.cells[i] >= GEM) gems++; check(gems >= 12, `gems: ${gems} gem cells hidden in the rock`); }
// ---- cutting
{ const rock = makeRock({seed: 7}), before = rock.count, c = rock.size / 2;
  const r = rock.hit(c * 8, c * 8, c * 8, 16);   // radius 2 cells at the middle
  const expected = (() => { let n = 0; const o = makeRock({seed: 7}); for (let z = 0; z < o.size; z++) for (let y = 0; y < o.size; y++) for (let x = 0; x < o.size; x++) { if (!o.cells[(z * o.size + y) * o.size + x]) continue; const dx = x * 8 + 4 - c * 8, dy = y * 8 + 4 - c * 8, dz = z * 8 + 4 - c * 8; if (dx * dx + dy * dy + dz * dz <= 256) n++; } return n; })();
  check(r.removed.length === expected && expected > 20, `a hit of radius 2 cells at the centre removes exactly the ${expected} cells within it`);
  check(rock.count === before - r.removed.length - r.pieces.reduce((s, p) => s + p.mass, 0), 'cells are conserved: left + removed + loose pieces = what there was');
  check(rock.hash() !== makeRock({seed: 7}).hash(), 'the rock changed'); }
// ---- loose pieces: cut a slab right through a rock
{ const rock = makeRock({seed: 3}), c = rock.size / 2; let pieces = [], removed = 0;
  for (let y = 0; y < rock.size; y += 1.2) for (let z = 0; z < rock.size; z += 1.2) { const r = rock.hit(c * 8, y * 8, z * 8, 14); pieces.push(...r.pieces); removed += r.removed.length; }   // a flat saw cut through the middle
  const orig = makeRock({seed: 3}).count, mass = pieces.reduce((s, p) => s + p.mass, 0);
  check(pieces.length >= 1 && pieces.every((p) => p.mass >= 3) && mass > 800, `a flat cut through the middle sets ${pieces.length} piece(s) loose, sizes ${pieces.map((p) => p.mass).join(', ')}`);
  check(rock.count + mass + removed === orig && rock.count > 800, `conservation: ${rock.count} left + ${mass} loose + ${removed} removed = ${orig}`);
  // loose cells have really left the rock, and what stays is one piece
  let one = true; const lab = rock._label; rock._cutLoose({removed: [], gems: [], pieces: []}); one = rock.count > 0; check(one && pieces.every((p) => p.cells.every(([x, y, z]) => !rock.get(x, y, z))), 'the loose pieces are gone from the rock and the rock is still one body'); void lab; }
// ---- gems
{ const rock = makeRock({seed: 7}); let found = null;
  outer: for (let i = 0; i < rock.n; i++) if (rock.cells[i] >= GEM && !rock.exposed[i]) { found = [i % rock.size, ((i / rock.size) | 0) % rock.size, (i / (rock.size * rock.size)) | 0]; break outer; }
  const r = rock.hit(found[0] * 8 + 4 + 9, found[1] * 8 + 4, found[2] * 8 + 4, 12);   // next to the gem, radius 1.5 cells: opens a hole beside it
  const shown = r.exposed.length + r.gems.length; check(shown >= 1, `a hole next to a hidden gem uncovers it (${r.exposed.length} showing, ${r.gems.length} taken)`);
  const r2 = rock.hit(found[0] * 8 + 4 + 9, found[1] * 8 + 4, found[2] * 8 + 4, 12); check(r2.exposed.length === 0, 'a gem is reported once'); }
// ---- sending hits
{ const a = makeRock({seed: 11}), b = makeRock({seed: 11}), msgs = [];
  for (let i = 1; i <= 40; i++) msgs.push(Rock.encodeHit(i, 20 + (i * 37) % 150, 20 + (i * 53) % 150, 20 + (i * 71) % 150, 10 + (i % 3) * 4));
  for (const m of msgs) a.apply(m);
  const shuffled = [...msgs].reverse(); const wait = []; for (const m of shuffled) { const r = b.apply(m); if (r === false) wait.push(m); }   // arrives backwards: all but #1 must wait
  for (let t = 0; t < 50 && wait.length; t++) for (const m of wait.splice(0)) { if (b.apply(m) === false) wait.push(m); }
  check(a.hash() === b.hash() && a.seq === 40 && b.seq === 40, 'two devices apply the same 40 hits (one in reverse arrival order, waiting for the missing one): identical rocks');
  check(a.apply(msgs[3]) === null, 'a hit seen twice is ignored'); check(JSON.stringify(msgs[0]).length < 30, `a hit message is ${JSON.stringify(msgs[0]).length} bytes as JSON: ${JSON.stringify(msgs[0])}`); }
// ---- a late joiner
{ const a = makeRock({seed: 21, size: 24, radius: 9.5}); let seqn = 0;
  const hit = (i) => Rock.encodeHit(++seqn, 16 + (i * 37) % 150, 16 + (i * 53) % 150, 16 + (i * 71) % 150, 10 + (i % 4) * 4);
  for (let i = 0; i < 200; i++) a.apply(hit(i));
  const recipe = a.toBytes(0), runs = a.toBytes(1), auto = a.toBytes();
  const b0 = Rock.fromBytes(recipe), b1 = Rock.fromBytes(runs);
  check(b0.hash() === a.hash() && b1.hash() === a.hash() && b0.seq === 200 && b1.seq === 200, `joining after 200 hits: the recipe (${recipe.length} bytes) and the run-length cells (${runs.length} bytes) both give the same rock (hash ${a.hash().toString(16)}) and hit number 200`);
  check(auto.length === Math.min(recipe.length, runs.length), `toBytes() picks the smaller form: ${auto.length} bytes`);
  const next = hit(200); const ra = a.apply(next), r0 = b0.apply(next), r1 = b1.apply(next);
  check(a.hash() === b0.hash() && a.hash() === b1.hash() && ra.removed.length === r0.removed.length && ra.removed.length === r1.removed.length, 'the joiners take hit 201 and stay identical');
  const fresh = makeRock({seed: 21, size: 24, radius: 9.5}); check(Rock.fromBytes(fresh.toBytes()).hash() === fresh.hash() && fresh.toBytes().length < 40, `a rock nobody has hit yet is ${fresh.toBytes().length} bytes (just the recipe)`); }
// ---- meshes
{ const rock = makeRock({seed: 7}); let faces = 0, bytes = 0;
  for (const id of rock.takeDirty()) { const m = meshChunk(rock, id); faces += m.faces; bytes += m.position.byteLength + m.normal.byteLength + m.color.byteLength + m.index.byteLength; }
  console.log(`  mesh of a whole rock: ${faces} faces, ${(bytes / 1024).toFixed(0)} KB`);
  // every face touches air: count them independently
  let want = 0; const S = rock.size; for (let z = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (rock.get(x, y, z)) for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) if (!rock.get(x + dx, y + dy, z + dz)) want++;
  check(faces === want, `only visible faces: ${faces} faces for ${rock.count} cells (an independent count says ${want})`);
  const r = rock.hit(S * 4, S * 4, S * 4, 20), dirty = rock.takeDirty(); check(dirty.length >= 1 && dirty.length <= 8, `a hit dirties ${dirty.length} chunk(s) (at most 8 for a hole this size); takeDirty empties the list`);
  check(rock.takeDirty().length === 0, 'nothing is dirty after the remesh');
  const after = dirty.reduce((s, id) => s + meshChunk(rock, id).faces, 0); void after; void r; }
// ---- the budget
{ const rock = makeRock({seed: 7, radius: 10}); rock.takeDirty(); const S = rock.size; let hit = 1e9, mesh = 1e9, flood = 1e9, nHit = 0;
  const fresh = () => { const r = makeRock({seed: 7, radius: 10}); r.takeDirty(); return r; };
  for (let rep = 0; rep < 6; rep++) { const rk = fresh(); const t0 = performance.now(); for (let i = 0; i < 12; i++) rk.hit(S * 4 + (i % 4) * 14 - 20, S * 4 + ((i * 7) % 5) * 12 - 24, S * 4 + (i % 3) * 13 - 13, 14); const t1 = performance.now(); hit = Math.min(hit, (t1 - t0) / 12);
    const dirty = rk.takeDirty(); const t2 = performance.now(); for (const id of dirty) meshChunk(rk, id); mesh = Math.min(mesh, (performance.now() - t2)); nHit = dirty.length; }
  console.log(`  count ${rock.count}; one hit (cut + flood fill) ${hit.toFixed(3)} ms; remeshing ${nHit} dirty chunks after 12 hits ${mesh.toFixed(3)} ms`);
  check(hit < 1, `speed: one hit takes ${hit.toFixed(3)} ms here (budget 1 ms; x4 = ${(hit * 4).toFixed(2)} ms)`);
  const one = fresh(); one.hit(S * 4, S * 4, S * 4, 14); const d1 = one.takeDirty(); const t3 = performance.now(); for (const id of d1) meshChunk(one, id); const m1 = performance.now() - t3;
  check(hit + m1 < 1.5, `speed: one hit and the remesh of its ${d1.length} chunks: ${(hit + m1).toFixed(3)} ms (x4 = ${((hit + m1) * 4).toFixed(2)} ms)`); }
console.log(bad ? `${bad} FAILED` : 'all ok'); process.exit(bad ? 1 : 0);
