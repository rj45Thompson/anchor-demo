// Beach Keeper: bots of three strengths play 200 rounds each. node beachkeeper/bots.mjs
import { newMatch, step, summary, GOLD } from './core.js';
const N = 200, skills = { weak: 0.45, medium: 0.58, strong: 0.7 };
function round(seed, lanes) { const S = newMatch({ seed, lanes }); let g = 0; while (!S.over && g++ < 6000) step(S); return S; }
const out = {};
for (const [name, skill] of Object.entries(skills)) {
  let gold = 0, saves = 0, thrown = 0, score = 0; const rates = [];
  for (let i = 1; i <= N; i++) { const S = round(i, [{ kind: 'bot', skill }]); const m = summary(S)[0]; saves += m.saves; thrown += m.thrown; score += m.score; rates.push(m.rate); if (m.rate >= GOLD) gold++; }
  rates.sort((a, b) => a - b); out[name] = { gold: gold / N, saveRate: saves / thrown, avgScore: score / N, p10: rates[20], p90: rates[180] };
  console.log(`solo ${name.padEnd(6)} skill ${skill}: gold (>=85 % saves) in ${(gold / N * 100).toFixed(0)} % of ${N} rounds; saves ${(saves / thrown * 100).toFixed(0)} % of ${thrown} balls; avg score ${(score / N).toFixed(0)}; 10th..90th percentile of save rate ${(rates[20] * 100).toFixed(0)}..${(rates[180] * 100).toFixed(0)} %`);
}
// two lanes side by side: who wins the round (more points)? equal bots must split ~50/50; strong must beat weak but not always
for (const [a, b] of [['medium', 'medium'], ['strong', 'strong'], ['strong', 'medium'], ['medium', 'weak'], ['strong', 'weak']]) {
  let wa = 0, wb = 0, tie = 0;
  for (let i = 1; i <= N; i++) { const S = round(1000 + i, [{ kind: 'bot', skill: skills[a] }, { kind: 'bot', skill: skills[b] }]); const m = summary(S); if (m[0].score > m[1].score) wa++; else if (m[1].score > m[0].score) wb++; else tie++; }
  console.log(`head to head ${a} (left) vs ${b} (right): left ${(wa / N * 100).toFixed(0)} %, right ${(wb / N * 100).toFixed(0)} %, ties ${(tie / N * 100).toFixed(0)} %`);
}
const worstGold = Math.max(...Object.values(out).map((o) => o.gold));
console.log(worstGold <= 0.6 ? `OK nobody wins (gold) over 60 %: highest ${(worstGold * 100).toFixed(0)} %` : `TOO EASY: gold ${(worstGold * 100).toFixed(0)} %`);
console.log(out.strong.gold > 0.1 ? 'OK a careful keeper can win' : 'TOO HARD for a careful keeper');
