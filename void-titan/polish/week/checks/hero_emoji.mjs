// hero-emoji: every hero, ability and item has a drawing in icons.js, and no screen prints the emoji itself.
import {readFileSync} from 'fs';
const bad = [], root = new URL('../../../', import.meta.url);
for (const f of ['main.js', 'select3d.js', 'shop.js', 'learn.js', 'betsui.js', 'versus.ui.js', 'loadout.js'])
  for (const m of readFileSync(new URL(f, root), 'utf8').matchAll(/\$\{(?:esc\()?[\w.\[\]]*\.ic\b|\.ic \+ '/g)) bad.push(f + ' prints ' + m[0]);
try { const I = await import(new URL('icons.js', root)), S = await import(new URL('sim.js', root));
  const keys = [...S.ROSTER.flatMap(r => [r.ic, ...r.ab.map(a => a.ic)]), ...S.ITEMS.map(i => i.ic)];
  for (const k of new Set(keys)) if (!I.has(k)) bad.push('no drawing for ' + k);
} catch (e) { bad.push('no icon set: ' + e.code); }
console.log(bad.length ? 'FAIL ' + bad.slice(0, 8).join('; ') : 'ok   every icon is drawn'); process.exit(bad.length ? 1 : 0);
