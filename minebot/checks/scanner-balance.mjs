// Ore kinds and scanners in numbers: which purchase order wins, and what it banks. node minebot/checks/scanner-balance.mjs [seeds=100] [folder with another game.js]
import {pathToFileURL} from 'node:url'; import path from 'node:path';
const N = +process.argv[2] || 100, dir = process.argv[3];
const G = await import(dir ? pathToFileURL(path.resolve(dir, 'game.js')).href : '../game.js');
const c = (x) => x.map(([a, b]) => ({c: a, a: b})), FIGHT = [['enemy_near', 'SHOOT'], ['hull_low', 'REPAIR'], ['cargo_full', 'SELL'], ['can_upgrade', 'UPGRADE'], ['can_build', 'BUILD'], ['can_improve', 'IMPROVE']];
const robot = ['drill', 'cargo', 'tracks', 'second'], scans = ['scan', 'deep', 'far'];
export const PLANS = {
  'starter rules': {rules: c([['enemy_near', 'SHOOT'], ['hull_low', 'REPAIR'], ['cargo_full', 'SELL'], ['always', 'MINE']]), order: []},
  'turrets only': {rules: c([...FIGHT, ['always', 'MINE']]), order: []},
  'robot parts, no scanner': {rules: c([...FIGHT, ['always', 'MINE']]), order: robot},
  'first scanner, rule never changed': {rules: c([...FIGHT, ['always', 'MINE']]), order: ['scan', ...robot]},
  'first scanner, then robot': {rules: c([...FIGHT, ['always', 'RICH']]), order: ['scan', ...robot]},
  'scanners first': {rules: c([...FIGHT, ['always', 'RICH']]), order: [...scans, ...robot]},
  'robot first, scanners after': {rules: c([...FIGHT, ['always', 'RICH']]), order: ['drill', 'cargo', 'tracks', ...scans, 'second']},
  'scanners only': {rules: c([...FIGHT, ['always', 'RICH']]), order: scans},
};
const med = (a) => a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : 0;
export function play(plan, seed) {
  const w = G.createWorld(seed);
  for (let i = 0; i < 9600 && !w.over; i++) { if (!w.saving) { const open = G.openImprovements(w), k = plan.order.find((x) => open.includes(x)); if (k) G.save(w, k); } G.step(w, plan.rules); }
  return w;
}
const out = {};
for (const [name, plan] of Object.entries(PLANS)) {
  if (dir && plan.rules.some((r) => !G.ACTIONS[r.a])) continue;
  const ws = Array.from({length: N}, (_, i) => play(plan, i + 1)), won = ws.filter((w) => w.over === 'won');
  out[name] = {win: won.length / N, bank: med(won.map((w) => w.money)), earned: med(ws.map((w) => w.earned)), deaths: ws.reduce((a, w) => a + w.deaths, 0) / N, wave: ws.reduce((a, w) => a + w.wave, 0) / N, early: med(ws.map((w) => w.at5 || 0))};
  const o = out[name]; console.log(name.padEnd(36), `won ${String(Math.round(o.win * 100)).padStart(3)}%  banked ${String(Math.round(o.bank)).padStart(5)}  earned ${String(Math.round(o.earned)).padStart(5)}  wrecks ${o.deaths.toFixed(1)}  waves ${o.wave.toFixed(1)}`);
}
if (!dir) {
  let bad = 0; const ok = (v, m) => { console.log((v ? 'ok   ' : 'FAIL ') + m); if (!v) bad++; };
  const none = out['robot parts, no scanner'], s1 = out['first scanner, then robot'], all = out['scanners first'], late = out['robot first, scanners after'], lazy = out['first scanner, rule never changed'];
  ok(out['starter rules'].win < .05, 'the starter rules still lose');
  ok([none, s1, all, late].every((o) => o.win >= .85), 'every full plan can win');
  ok(Math.min(s1.bank, all.bank, late.bank) > none.bank, 'a scanner used well banks more than none');
  ok(Math.max(s1.bank, all.bank, late.bank) < none.bank * 1.9, 'but it does not dwarf the rest');
  ok(all.bank > lazy.bank && s1.bank > lazy.bank, 'the scanner pays only when the robot is taught to use it');
  ok(Math.max(all.bank, late.bank) < 1.3 * Math.min(all.bank, late.bank), 'scanner first or robot first: both are good plans');
  process.exit(bad ? 1 : 0);
}
