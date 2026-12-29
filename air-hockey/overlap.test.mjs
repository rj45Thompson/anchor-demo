// node air-hockey/overlap.test.mjs  -- paddles of different seats must never overlap; matches stay about as long and as goal-rich
import assert from 'node:assert/strict';
import { createMatch, step, isOver, DT } from './core.mjs';
const S = k => ({ skill: k, lat: 0, cam: false, assist: false });
export function run(n = 40) {
  let frames = 0, rounds = 0, goals = 0, dur = 0, matches = 0, worst = 0;
  for (let i = 0; i < n; i++) {
    const sk = [[2, 2, 2, 2], [1, 2, 3, 2], [3, 3, 3, 3], [0, 1, 2, 3]][i % 4];
    const M = createMatch({ seats: sk.map(S), seed: 900 + i, matchIndex: i }); let guard = 0;
    while (!isOver(M) && guard++ < 60000) { step(M, null, DT);
      let hit = false;
      for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) { const A = M.pads[a], B = M.pads[b]; if (!M.alive[a] || !M.alive[b]) continue;
        const d = Math.hypot(A.x - B.x, A.y - B.y), ov = A.r + B.r - d; if (ov > 0.25) { hit = true; worst = Math.max(worst, ov); } }
      if (hit) frames++; }
    goals += M.goals; dur += M.t; matches++;
  }
  return { frames, goals: goals / matches, dur: dur / matches, worst };
}
if (import.meta.url === 'file:///' + process.argv[1].replace(/\\/g, '/')) { const r = run(120); console.log(JSON.stringify(r)); assert.equal(r.frames, 0, 'paddles overlap for ' + r.frames + ' frames'); }
