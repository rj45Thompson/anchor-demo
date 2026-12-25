// node skill_tune.mjs [game ...] : finds, per game, the kid-mode stall share (0..0.95) that puts a child-level bot at about 50 of 100 against three kid-mode computer players (mean of the four seats)
import { GAMES } from './main_games.mjs'; import { rate } from './skill_sim.mjs';
process.env.N = process.env.N || '100';
const argv = process.argv.slice(2), out = {};
for (const mod of GAMES.filter((g) => !argv.length || argv.includes(g.id))) { if (mod.kidStall === 0 && !argv.includes(mod.id)) continue; let best = null; const tried = [];
  for (const p of (process.env.GRID ? process.env.GRID.split(',').map(Number) : [0, .2, .35, .5, .65, .8, .9])) { const k = rate(mod, true, p), m = k.reduce((a, b) => a + b, 0) / 4; tried.push(p + ':' + Math.round(m)); if (!best || Math.abs(m - 50) < Math.abs(best.m - 50)) best = { p, m, k }; if (m > 62) break; }
  out[mod.id] = best.p; console.log(mod.id.padEnd(10), 'best p', best.p, 'mean', Math.round(best.m), best.k.join('/'), ' tried', tried.join(' ')); }
console.log(JSON.stringify(out));
