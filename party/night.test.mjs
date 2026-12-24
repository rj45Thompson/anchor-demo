import { nightPick } from './framework.js';
{ const all = Array.from({ length: 15 }, (_, i) => ({ id: 'g' + i })), luck = new Set(['g0', 'g1', 'g2']); let hist = [], bad = 0, badL = 0;
  for (let n = 0; n < 40; n++) { const l = nightPick(all, hist, 5, n + 1, luck).map((m) => m.id); hist = hist.concat(l); }
  for (let k = 0; k < hist.length; k++) { for (let j = Math.max(0, k - 8); j < k; j++) if (hist[j] === hist[k]) bad++; if (k && luck.has(hist[k]) && luck.has(hist[k - 1])) badL++; }
  console.log(bad === 0 && badL === 0 ? 'ok nightPick (no repeat within 8, no luck pair)' : 'FAIL nightPick', bad, badL); if (bad || badL) process.exitCode = 1; }
