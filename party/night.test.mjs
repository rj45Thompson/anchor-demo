import fs from 'node:fs';
import { nightPick } from './framework.js';
import { GAMES } from './main_games.mjs';
{ const all = Array.from({ length: 15 }, (_, i) => ({ id: 'g' + i })), luck = new Set(['g0', 'g1', 'g2']); let hist = [], bad = 0, badL = 0;
  for (let n = 0; n < 40; n++) { const l = nightPick(all, hist, 5, n + 1, luck).map((m) => m.id); hist = hist.concat(l); }
  for (let k = 0; k < hist.length; k++) { for (let j = Math.max(0, k - 8); j < k; j++) if (hist[j] === hist[k]) bad++; if (k && luck.has(hist[k]) && luck.has(hist[k - 1])) badL++; }
  console.log(bad === 0 && badL === 0 ? 'ok nightPick (no repeat within 8, no luck pair)' : 'FAIL nightPick', bad, badL); if (bad || badL) process.exitCode = 1; }
// the real list: every night of 5 shows at least 3 places and never the beach twice in a row, on a new phone and night after night
{ const src = fs.readFileSync(new URL('./main.js', import.meta.url), 'utf8'), top = new Set([...src.match(/const TOP = new Set\(\[([^\]]*)\]/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1])), play = GAMES.filter((g) => top.has(g.id)), luck = new Set(['rps', 'potato']); let good = 0, rep = 0, hist = []; const seen = {};
  for (let n = 0; n < 200; n++) { const h = n < 100 ? [] : hist, l = nightPick(play, h, 5, n * 7 + 1, luck), prev = GAMES.find((g) => g.id === h[h.length - 1]), run = prev ? [prev, ...l] : l; if (n >= 100) { l.forEach((m) => { rep += hist.slice(-8).includes(m.id); seen[m.id] = (seen[m.id] || 0) + 1; hist.push(m.id); }); }
    good += new Set(l.map((m) => m.place).filter(Boolean)).size >= 3 && !run.some((m, i) => i && !m.place && !run[i - 1].place); }
  const c = play.map((m) => seen[m.id] || 0), ok = good === 200 && !rep && Math.min(...c) >= 12; console.log((ok ? 'ok ' : 'FAIL ') + `${good} of 200 nights with 3 places and no beach twice in a row; ${rep} repeats within 8; each of ${play.length} games ${Math.min(...c)} to ${Math.max(...c)} times in 100 nights`); if (!ok) process.exitCode = 1; }
