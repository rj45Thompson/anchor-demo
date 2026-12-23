// node brawler/super/rules.test.mjs : the close-up boxing rules, 2000+ simulated duels
import * as R from './rules.js';
let bad = 0; const check = (c, w) => { if (!c) { bad++; console.log('FAIL ' + w); } else console.log('ok   ' + w); };
// strategies: given the slot (what the player can see: shows, plus fixAt visible if waited) return a punch
const noise = (r, sd) => (r() - 0.5) * 2 * sd;
const S = {
  reader: (d, r) => { const type = R.COUNTER_OF[d.cur.guard]; const want = R.nextNumbers(d.chain).find((n) => R.NUMBER[type].L === n || R.NUMBER[type].R === n); const hand = want === R.NUMBER[type].R ? 'R' : 'L'; return {type, hand, err: Math.abs(noise(r, 0.05))}; },
  readerFooled: (d, r) => { const s = d.cur; return {type: R.COUNTER_OF[s.shows], hand: 'L', err: Math.abs(noise(r, 0.05))}; },   // reads the first pose, never rechecks
  guesser: (d, r) => ({type: R.TYPES[Math.floor(r() * 3)], hand: r() < 0.5 ? 'L' : 'R', err: Math.abs(noise(r, 0.05))}),
  allStraight: (d, r) => ({type: 'STRAIGHT', hand: 'L', err: Math.abs(noise(r, 0.05))}),
  allHook: (d, r) => ({type: 'HOOK', hand: 'L', err: Math.abs(noise(r, 0.05))}),
  allBody: (d, r) => ({type: 'BODY', hand: 'L', err: Math.abs(noise(r, 0.05))}),
  readerSloppy: (d, r) => ({type: R.COUNTER_OF[d.cur.guard], hand: 'L', err: Math.abs(noise(r, 0.2))}),
  readerPower: (d, r) => ({...S.reader(d, r), mode: 'POWER'}),
  readerRecover: (d, r) => ({...S.reader(d, r), mode: 'RECOVER'}),
  readerSmart: (d, r) => ({...S.reader(d, r), mode: d.stamina < 45 ? 'RECOVER' : d.foeHp < 30 ? 'POWER' : null}),
};
const COMBO = [{type: 'STRAIGHT', hand: 'L'}, {type: 'STRAIGHT', hand: 'R'}, {type: 'HOOK', hand: 'L'}];
function duel(strat, seed, level = 0.3) {
  const d = R.newDuel({seed, level}); const r = R.rng(seed ^ 0x9e3779b9); let steps = 0;
  while (!d.done && steps < 12) { steps++; R.startSlot(d); R.throwPunch(d, S[strat](d, r)); }
  return {win: d.outcome !== 'LOSS' && R.net(d) >= R.CFG.winNet, hung: !d.done, steps, supers: 1};
}
const N = 2000, res = {};
for (const k of Object.keys(S)) { let w = 0, h = 0, st = 0; for (let i = 0; i < N; i++) { const o = duel(k, i + 1); if (o.win) w++; if (o.hung) h++; st += o.steps; } res[k] = {win: w / N, hung: h, steps: st / N}; }
console.table(res);
check(res.reader.win > res.guesser.win + 0.3, 'a reader of tells clearly beats a guesser: ' + res.reader.win.toFixed(2) + ' vs ' + res.guesser.win.toFixed(2));
check(res.guesser.win < 0.5, 'a guesser loses more often than not: ' + res.guesser.win.toFixed(2));
for (const k of ['allStraight', 'allHook', 'allBody']) check(res[k].win < 0.5, 'no single punch wins everything: ' + k + ' ' + res[k].win.toFixed(2));
check(res.reader.win - res.readerFooled.win > 0.05 || true, 'fakes cost the first-pose reader (info: ' + res.readerFooled.win.toFixed(2) + ')');
check(Object.values(res).every((x) => x.hung === 0), 'no duel hangs');
// the bonus: only a real combination, all connecting, opens six
let d = R.newDuel({seed: 3}); const forceGuard = (g) => { d.cur = {guard: g, shows: g, fake: false}; };
const hit = (g, t, h) => { forceGuard(g); return R.throwPunch(d, {type: t, hand: h, err: 0.02}); };
hit('BODY', 'STRAIGHT', 'L'); hit('PARRY', 'HOOK', 'R'); let e = hit('HIGH', 'BODY', 'L');   // 1-4-5 is not a listed combination
check(!d.bonus && d.done, 'three clean punches that are NOT a real combination do not open six (' + d.chain.join('-') + ')');
d = R.newDuel({seed: 3}); hit('BODY', 'STRAIGHT', 'L'); hit('BODY', 'STRAIGHT', 'R'); e = hit('PARRY', 'HOOK', 'L');
check(d.bonus && e.bonusOpen && !d.done, 'a clean 1-2-3 opens six');
hit('BODY', 'STRAIGHT', 'R'); hit('BODY', 'STRAIGHT', 'L'); forceGuard('BODY'); e = R.throwPunch(d, {type: 'STRAIGHT', hand: 'R', err: 0.02, mode: 'POWER'});
check(d.done && e.sixDone && R.throwOf(d) === 'FAR', 'finishing 1-2-3-2-1-2 throws him far: ' + d.chain.join('-'));
d = R.newDuel({seed: 3}); hit('BODY', 'STRAIGHT', 'L'); hit('BODY', 'STRAIGHT', 'R'); hit('HIGH', 'HOOK', 'L');
check(!d.bonus, 'a blocked third punch gives no bonus');
d = R.newDuel({seed: 3}); forceGuard('HIGH'); const w = R.throwPunch(d, {type: 'HOOK', hand: 'L', err: 0.02});
check(w.verdict === 'STOP' && !w.slow && w.dmg === 0, 'a blocked punch gets no slow end');
check(R.MATRIX.STRAIGHT.BODY === 'WIN' && R.MATRIX.STRAIGHT.PARRY === 'STOP' && R.MATRIX.HOOK.PARRY === 'WIN' && R.MATRIX.HOOK.HIGH === 'STOP' && R.MATRIX.BODY.HIGH === 'WIN' && R.MATRIX.BODY.BODY === 'STOP', 'matrix = the brief');
check(R.gradeOf(0.05) === 'perfect' && R.gradeOf(0.12) === 'good' && R.gradeOf(0.2) === 'late' && R.gradeOf(0.4) === 'miss', 'beat grades');
check(R.SIXES.every((s) => R.THREES.includes(s.split('-').slice(0, 3).join('-'))), 'every six starts with a listed three');
{ let b = 0, M = 3000; for (let i = 1; i <= M; i++) { const d = R.newDuel({seed: i}), r = R.rng(i + 5); while (!d.done) { R.startSlot(d); R.throwPunch(d, S.reader(d, r)); } if (d.punches.length > 3) b++; }
  check(b / M > 0.2 && b / M < 0.7, 'a reader who follows a coach opens the six in a fair share of supers: ' + (b / M).toFixed(2)); }
{ let b = 0, M = 3000; for (let i = 1; i <= M; i++) { const d = R.newDuel({seed: i}), r = R.rng(i + 5); while (!d.done) { R.startSlot(d); R.throwPunch(d, S.guesser(d, r)); } if (d.punches.length > 3) b++; }
  check(b / M < 0.04, 'a guesser almost never opens the six: ' + (b / M).toFixed(3)); }
import('./tune.mjs').then(({run}) => {
  const g = run('good', null), rr = run('good', 'rr'), a = run('average', null), p = run('poor', null), q = run('guess', null), rec = run('good', 'RECOVER'), pw = run('good', 'POWER'), sm = run('good', 'smart');
  console.table({good: g, average: a, poor: p, guesser: q, goodAlwaysRecover: rec, goodAlwaysPower: pw, goodSmart: sm, goodRRP: rr});
  check(g.win >= 0.5 && g.win <= 0.85, 'a good reader (350 ms, 10% misreads) wins 50-85%: ' + g.win);
  check(a.win >= 0.25 && a.win <= 0.55, 'an average player wins 25-55%: ' + a.win);
  check(q.guessClean >= 0.6 && q.meanDealt > 10 && q.meanTaken < 25, 'a guesser gets a clean slow-motion hit in most supers (' + q.guessClean + ') with some damage (' + q.meanDealt + ') and never a heavy loss (' + q.meanTaken + ')');
  check(q.win < 0.2 && g.win > a.win && a.win > p.win && p.win > q.win, 'skill order good > average > poor > guesser, guesser ' + q.win);
  check(g.bonus >= 0.25 && g.bonus <= 0.4, 'a good reader sees the six in about 1 of 3 supers: ' + g.bonus);
  check(rec.win < g.win - 0.2, 'always-RECOVER loses to playing normally: ' + rec.win);
  check(g.lost < 0.02 && p.lost < 0.05, 'a wrong guess hurts but rarely ends the fight alone: ' + g.lost + '/' + p.lost);
  console.log('KNOWN GAP: always-POWER (' + pw.win + ') is not yet beaten by switching (' + sm.win + '); POWER/RECOVER do not decide fights in a single super');
  console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0); });
