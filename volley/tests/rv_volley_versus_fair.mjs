// Two people of equal skill, one screen, 2 PLAYERS: VERSUS on each level. The match is set up by the shipped menu; then the same hands (core's think at skill 0.7, answering through the
// "person" input path) hold both human seats, and the match is played out many times from that set-up. Control: the same with both sides given the same team and the same helper.
import {loadVolley, url, check, done} from './rv_volley.mjs';
const C = await import(url('volley/core.js')), N = +process.argv[2] || 120;
const P = await loadVolley();
function series(set, even) {
  let won = 0, pts = [0, 0];
  for (let n = 0; n < N; n++) {
    const m = C.newMatch({teams: even ? [set.teams[0], set.teams[0]] : set.teams, humans: set.humans, seed: 100 + n * 77, to: set.to, serving: n & 1});
    m.players.forEach((p, i) => { p.skill = even ? 0.78 : set.skill[i]; });
    for (const p of m.players) if (p.human !== null) p.skill = 0.7;
    for (let t = 0; t < 120 * 1500 && m.phase !== 'over'; t++) { const inp = [{}, {}]; for (const p of m.players) if (p.human !== null) inp[p.human] = m.freeze > 0 ? {mx: 0, mz: 0, a: false, b: false} : C.think(m, p, C.DT); C.step(m, inp); m.events.length = 0; }
    if (m.winner === 0) won++; pts[0] += m.score[0]; pts[1] += m.score[1];
  }
  return {pct: Math.round(100 * won / N), pts};
}
for (const mode of ['2 PLAYERS: VERSUS']) for (const lvl of ['EASY', 'NORMAL', 'HARD']) {
  await P.menu('PLAY'); await P.menu(mode); await P.menu(lvl); const m = __slam.m, set = {teams: m.teams, humans: m.players.map((p) => p.human), skill: m.players.map((p) => p.skill), to: m.to};
  const d = (t) => `${m.teams[t].name} (power ${m.teams[t].power} speed ${m.teams[t].speed} jump ${m.teams[t].jump}), helper skill ${set.skill[t * 2 + 1]}`;
  const r = series(set, false), e = series(set, true); console.log(`${lvl}: player 1 has ${d(0)} | player 2 has ${d(1)}`);
  check(e.pct > 35 && e.pct < 65, `  control, same team and helper on both sides: player 1 wins ${e.pct}% of ${N}`);
  check(r.pct > 35 && r.pct < 65, `  as shipped: player 1 wins ${r.pct}% of ${N} (points ${r.pts.join(' to ')})`);
  P.key('Escape'); await P.frame(16, 2); await P.menu('QUIT');
}
done();
