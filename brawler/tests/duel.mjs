// Does defence pay? Two scripted players on the same two streets and the same seeds: one walks up and mashes jab, one blocks when a blow is coming
// and punishes afterwards. Prints how long each stays on their feet.   node brawler/tests/duel.mjs
import * as C from '../core.js';

const DT = 1 / 60;
function bot(g, p, clock, blocks) {
  let e = null, bd = 1e9;
  for (const f of g.fighters) if (f.team === 1 && f.state !== 'ko') { const d = Math.abs(f.x - p.x) + Math.abs(f.z - p.z) * 2; if (d < bd) { bd = d; e = f; } }
  if (!e) return {};
  const dx = e.x - p.x, dz = e.z - p.z, beat = Math.floor(clock / 0.14) % 2 === 0;
  if (blocks) for (const f of g.fighters) {
    if (f.team !== 1 || f.state !== 'attack' || Math.abs(f.z - p.z) > 1) continue;
    const m = C.moveOf(f.kind, f.move), until = m.a - f.t, near = Math.abs(f.x - p.x) < m.reach * C.KINDS[f.kind].size + 0.5;
    if (near && until < 0.14 && f.t < m.b) {
      if ((f.x > p.x) !== (p.face > 0)) return {x: Math.sign(f.x - p.x) * 0.3};
      return {block: true};
    }
  }
  if (Math.abs(dz) > 0.4 || Math.abs(dx) > 1.3) return {x: Math.abs(dx) > 1.15 ? Math.sign(dx) : 0, z: Math.abs(dz) > 0.2 ? Math.sign(dz) : 0};
  if ((dx > 0) !== (p.face > 0)) return {x: Math.sign(dx) * 0.3};
  if (!blocks) return {punch: beat};
  return Math.floor(clock / 2.3) % 3 === 2 ? {kick: beat} : {punch: beat};
}
// seconds on their feet across Spin Street and then Meat Row, 75 s on each at most
export function survive(blocks, seed) {
  const g = C.newGame({seed}), p = g.players[0];
  let t = 0;
  for (const area of ['spin', 'market']) {
    C.enterArea(g, area, C.AREAS[area].length / 2);
    for (let s = 0; s < 75; s += DT) {
      const inp = bot(g, p, t, blocks);
      if (p.x < 3 || p.x > C.AREAS[area].length - 3) inp.x = Math.sign(C.AREAS[area].length / 2 - p.x);
      C.step(g, DT, [inp]); t += DT;
      if (p.state === 'ko') { survive.hp = 0; return t; }
    }
  }
  survive.hp = p.hp; return t;
}
export function compare(seeds = 12) {
  let mash = 0, block = 0, mashDone = 0, blockDone = 0, mashHp = 0, blockHp = 0;
  for (let s = 1; s <= seeds; s++) {
    const a = survive(false, s * 7919); mashHp += survive.hp / seeds; const b = survive(true, s * 7919); blockHp += survive.hp / seeds;
    mash += a / seeds; block += b / seeds; mashDone += a > 149; blockDone += b > 149;
  }
  return {mash, block, mashDone, blockDone, seeds, mashHp, blockHp};
}
if (process.argv[1]?.endsWith('duel.mjs')) {
  const r = compare();
  console.log(`jab masher: ${r.mash.toFixed(0)} s on their feet, finished both streets ${r.mashDone}/${r.seeds}`);
  console.log(`blocking:   ${r.block.toFixed(0)} s on their feet, finished both streets ${r.blockDone}/${r.seeds}`);
}
