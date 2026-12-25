// node skill_sim.mjs [game ...]  headless numbers (no browser): sole wins of 100 seeds.
//  best  = seat 0 is the strongest bot (level 0, no lag) against three level-3 bots           (target >= 45 in skill games)
//  kid   = seat 0 plays like a child (level 3 bot) against three KID-MODE computer players     (target 45-55: the kid's CPUs are clearly weaker)
//  norm  = seat 0 level 3 against three level-3 normal CPUs                                    (chance is about 25)
import { rng, SEATS, rank } from './framework.js';
const F = process.argv.slice(2).length ? process.argv.slice(2) : ['potato', 'limbo', 'swim'];
const FILES = { potato: 'potato', limbo: 'limbo', swim: 'swim', magnet: 'magnet', sprint: 'sprint' };
function run(mod, seed, hsk, oth, kidCpus) { const h = seed % 4, sk = [0, 1, 2, 3].map((i) => (i === h ? hsk : oth)); const r = rng(seed + 7), core = mod.make(seed, SEATS); core.sk = sk; core.kidCpu = [0, 1, 2, 3].map((i) => (kidCpus && i !== h ? 1 : 0)); let t = 0; const inp = [0, 1, 2, 3].map(() => ({})); const dt = 1 / 30;
  while (!core.done && t < 90) { for (let i = 0; i < SEATS; i++) Object.assign(inp[i], { a: false, h: false, x: 0, y: 0, cell: -1 }, core.bot(i, t, r)); core.step(dt, inp); t += dt; } return [core.score.slice(), h]; }
const sole = ([s, h]) => { const pl = rank(s); return pl[h] === 0 && pl.filter((p) => p === 0).length === 1; };
console.log('game'.padEnd(8), 'best-vs-3 (>=45)', 'kid-vs-kidCPUs (45-55)', 'level3-vs-level3 (~25)');
for (const f of F) { const mod = (await import('./games/' + (FILES[f] || f) + '.js')).default; let b = 0, k = 0, n = 0; const N = 200;
  for (let s = 1; s <= N; s++) { if (sole(run(mod, s * 13 + 1, 0, 3, false))) b++; if (sole(run(mod, s * 13 + 1, 3, 3, true))) k++; if (sole(run(mod, s * 13 + 1, 3, 3, false))) n++; }
  console.log(f.padEnd(8), String(Math.round(b / N * 100)).padStart(10), String(Math.round(k / N * 100)).padStart(16), String(Math.round(n / N * 100)).padStart(22)); }
