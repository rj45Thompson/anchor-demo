// node skill_sim.mjs [game ...]  headless numbers, ALWAYS per seat (sole wins of 200 seeds, hero fixed in each seat 0..3):
//  kid  = a child-level bot (level 3) against three KID-MODE computer players          target 45-55 in skill games, ~25 chance in pure luck games
//  best = the strongest bot (level 0) against three level-3 bots                        target 45+ in skill games
//  seats of one row must be at most 8 points apart
import { rng, SEATS, rank, kidify } from './framework.js';
import { GAMES } from './main_games.mjs';
const HUB = process.env.HUB === '1', /* HUB=1: the hero's presses come as the real input hub sends them (held on every press) */ argv = process.argv.slice(2), N = +(process.env.N || 200);
export function run(mod, seed, h, hsk, oth, kid, stall) { const r = rng(seed + 7), core = mod.make(seed, SEATS); core.sk = [0, 1, 2, 3].map((i) => (i === h ? hsk : oth)); core.kidCpu = [0, 1, 2, 3].map((i) => (kid && i !== h ? 1 : 0));
  if (kid) core.kidStall = stall ?? mod.kidStall; kidify(core); let t = 0; const inp = [0, 1, 2, 3].map(() => ({})); const dt = 1 / (+process.env.HZ || 30); core.dt = dt;
  while (!core.done && t < 90) { for (let i = 0; i < SEATS; i++) { const b = core.bot(i, t, r); if (HUB && i === h && b.a) { b.h = true; b.n = 1; } Object.assign(inp[i], { a: false, h: false, x: 0, y: 0, cell: -1, n: undefined }, b); } core.step(dt, inp); t += dt; } return core.score.slice(); }
const sole = (s, h) => { const pl = rank(s); return pl[h] === 0 && pl.filter((p) => p === 0).length === 1; };
export function rate(mod, kid, stall) { const out = []; for (let h = 0; h < 4; h++) { let w = 0; for (let s = 1; s <= N; s++) if (sole(run(mod, s * 131 + 17, h, kid ? 3 : 0, 3, kid, stall), h)) w++; out.push(Math.round(w / N * 100)); } return out; }
if (import.meta.url === new URL(process.argv[1], 'file:///').href || process.argv[1].endsWith('skill_sim.mjs')) {
  console.log('game'.padEnd(10), 'KID seats 0-3'.padEnd(18), 'mean', ' BEST seats 0-3'.padEnd(18), 'mean', ' flags');
  for (const mod of GAMES.filter((g) => !argv.length || argv.includes(g.id))) { const k = rate(mod, true), b = rate(mod, false), m = (a) => Math.round(a.reduce((x, y) => x + y, 0) / 4), sp = (a) => Math.max(...a) - Math.min(...a);
    const fl = []; if (m(k) < 45 || m(k) > 55) fl.push('KID MEAN'); if (sp(k) > 8) fl.push('KID SEAT SPREAD ' + sp(k)); if (m(b) < 45) fl.push('BEST<45'); if (sp(b) > 8) fl.push('BEST SPREAD ' + sp(b));
    console.log(mod.id.padEnd(10), k.join('/').padEnd(18), String(m(k)).padStart(3), ' ', b.join('/').padEnd(16), String(m(b)).padStart(3), ' ', fl.join(' ')); } }
