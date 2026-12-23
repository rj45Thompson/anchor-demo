import * as R from './rules.js'; import {humanPunch, SKILL} from './human.mjs';
if (process.env.CFG) Object.assign(R.CFG, JSON.parse(process.env.CFG)); if (process.env.WD) R.setWin?.(+process.env.WD);
const N = +process.env.N || 3000;
export function run(skill, policy, seedOff = 0) {
  let w = 0, b = 0, ends = 0, cl = 0, dl = 0, tk = 0;
  for (let i = 1; i <= N; i++) { const d = R.newDuel({seed: i + seedOff, level: 0.4}), r = R.rng(i * 7 + 3 + seedOff);
    while (!d.done) { R.startSlot(d); R.throwPunch(d, skill === 'guess' ? {type: R.TYPES[(r() * 3) | 0], hand: r() < .5 ? 'L' : 'R', err: Math.abs((r() - .5) * .16), mode: policy} : humanPunch(d, r, skill, policy)); }
    if (d.outcome !== 'LOSS' && R.net(d) >= R.CFG.winNet) w++; if (d.punches.length > 3) b++; if (d.punches.some((x) => x.verdict === 'WIN')) cl++; dl += d.dealt; tk += d.taken; if (d.outcome === 'LOSS') ends++; }
  return {guessClean: +(cl / N).toFixed(3), meanDealt: +(dl / N).toFixed(1), meanTaken: +(tk / N).toFixed(1), win: +(w / N).toFixed(3), bonus: +(b / N).toFixed(3), lost: +(ends / N).toFixed(3)};
}
if (process.argv[1].endsWith('tune.mjs')) for (const [s, p] of [['good', null], ['good', 'POWER'], ['good', 'RECOVER'], ['good', 'switch'], ['good', 'smart'], ['good', 'rr'], ['average', 'rr'], ['average', null], ['average', 'smart'], ['poor', null], ['guess', null]]) console.log(s, p, JSON.stringify(run(s, p)));
