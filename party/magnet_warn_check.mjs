// arrow lead time: for every moment a junk stack ENTERS a magnet's grab window, how long was its arrow already on? must be >= 0.5 s (round start excluded)
import magnet from './games/magnet.js';
let worst = 9, n = 0, bad = 0;
for (let seed = 1; seed <= 300; seed++) { const c = magnet.make(seed); const dt = 1 / 120;
  for (let i = 0; i < 4; i++) for (let k = 0; k < c.it.length; k++) { if (c.it[k].kind !== 'junk') continue; let was = false, on = null;
    for (let t = 0; t < 30; t += dt) { c.t = t; const inw = Math.abs(c.ix(k) - c.mx(i)) < .28, w = c.warn(k, i); if (w && on === null) on = t; if (!w) on = null;
      if (inw && !was && t > 1.0) { n++; const lead = on === null ? 0 : t - on; worst = Math.min(worst, lead); if (lead < .5) bad++; } was = inw; } } }
console.log('window entries', n, 'worst lead', worst.toFixed(2), 's', 'under 0.5 s:', bad);
