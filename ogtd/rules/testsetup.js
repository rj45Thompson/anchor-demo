// ?test=1&wave=N (the grader's start): the solo game begins in the break before wave N with a fair set of towers for that wave, so the wave-10 boss,
// the wave-15 elite pack and the wave-20 boss can be seen. NEVER active without test=1 (testWave returns null). Pure, node tests it (tests/guide.test.mjs GD-28).
import { hintSpot } from './guide.js';
export function testWave(search) {
  const q = new URLSearchParams(search || '');
  if (q.get('test') !== '1') return null;
  const n = Math.floor(Number(q.get('wave')));
  return Number.isFinite(n) && n >= 2 && n <= 55 ? n : null;
}
// A fair set: the kind of defence a careful player has by wave n. Squares by road cover (best first), towers alternating Watchtower and Drum Cannon in the three picked
// elements; from wave 8 on they are upgraded to the element towers, from wave 14 on a third of them to the second level, and a few more are added each wave.
export function testStart(S, g, n) {
  const b = g.board, pts = [];
  for (const l of b.legs) for (let d = 0; d < l.len; d += 40) { const k = d / l.len; pts.push([l.ax + (l.bx - l.ax) * k, l.ay + (l.by - l.ay) * k]); }
  const tiles = [];
  for (let cx = 0; cx < b.cols; cx++) for (let cy = 0; cy < b.rows; cy++) {
    if (S.canPlace(g, cx, cy)) continue;
    const x = (cx + 0.5) * b.tile, y = (cy + 0.5) * b.tile; let c = 0; for (const [px, py] of pts) if ((px - x) ** 2 + (py - y) ** 2 < 480 * 480) c++;
    tiles.push({ cx, cy, c });
  }
  tiles.sort((p, q) => q.c - p.c || p.cx - q.cx || p.cy - q.cy);
  for (const e of ['fire', 'water', 'earth']) g.elem[e] = n >= 14 ? 3 : n >= 8 ? 2 : 1;
  g.picks = 0; g.picksUsed = 3;
  const count = Math.min(tiles.length, 4 + Math.round(n * 0.9)), els = ['FIRE', 'WATER', 'EARTH'], fams = ['ARCHER', 'CANNON'];
  const spread = [];                                                          // keep towers two squares apart where the field allows it
  for (const t of tiles) if (spread.length < count && spread.every((s) => Math.max(Math.abs(s.cx - t.cx), Math.abs(s.cy - t.cy)) >= 2)) spread.push(t);
  for (const t of tiles) if (spread.length < count && !spread.includes(t)) spread.push(t);
  spread.forEach((t, i) => {
    const fam = fams[i % 2], el = els[i % 3];
    let type = n >= 8 ? `${el} ${fam}` : fam;
    if (n >= 14 && i % 3 === 0) type = `${el} 2`;
    if (n >= 19 && i % 6 === 0) type = `${el} 3`;
    if (!S.TOWER[type]) type = fam;
    const tw = S.makeTower(g, type, t.cx, t.cy); tw.busy = 0; g.towers.push(tw);
  });
  g.wave = n - 1; g.phase = 'break'; g.timer = 6; g.gold = 300; g.lives = g.startLives;
  g.events.push({ e: 'incoming', ...S.adviseWave(g, n) });
  return g.towers.length;
}
