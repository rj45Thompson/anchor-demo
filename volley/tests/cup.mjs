// How often a player of a given skill wins each round of the cup, with the computer playing both sides. node volley/tests/cup.mjs [matches]
import {readFileSync} from 'node:fs';
import {TEAMS, newMatch, step} from '../core.js';
const main = readFileSync(new URL('../main.js', import.meta.url), 'utf8');
const SKILLS = JSON.parse(main.match(/const SKILLS = (\[[^\]]+\])/)[1]);
const N = +process.argv[2] || 300, ladder = [1, 2, 3, 4, 5];
for (const [who, skill] of [['first-timer', 0.25], ['good player', 0.75]]) {
  const row = SKILLS.map((foe, r) => {
    let won = 0;
    for (let n = 0; n < N; n++) {
      const m = newMatch({teams: [TEAMS[0], TEAMS[ladder[r]]], humans: [null, null, null, null], seed: 1000 * r + n + 1, to: 11, serving: n & 1});
      for (const p of m.players) p.skill = p.team ? foe : p.i ? 0.78 : skill;
      for (let t = 0; t < 120 * 1800 && m.phase !== 'over'; t++) { step(m, []); m.events.length = 0; }
      if (m.winner === 0) won++;
    }
    return `${Math.round(100 * won / N)}%`.padStart(4);
  });
  console.log(who.padEnd(12), 'wins by round:', row.join('  '));
}
