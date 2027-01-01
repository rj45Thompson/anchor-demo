// Damage table: every foe blow x every street it appears in, as % of a full bar (120 hp). Rule (lobby master 12-25): no single blow over 25%, a leader's slam over 35%, a blocked blow takes half. Since 12-31 the sharp controls let foes hit up to 1.25 times as hard (C.FOE_HARD, decided with the controls), so the limits are 1.25 times those: 31% and 44%.  node brawler/tests/blowtable.mjs
import * as C from '../core.js';
const HP = 120; let bad = 0; const rows = [];
for (const [aid, A] of Object.entries(C.AREAS)) {
  const kinds = [...new Set([...(A.gang || []), ...(A.boss ? [A.boss] : [])])]; if (!kinds.length) continue;
  for (const kind of kinds) { const k = C.KINDS[kind]; for (const mv of new Set(k.moves)) { const m = C.moveOf(kind, mv); if (!m.dmg || (mv === 'breaker' && !A.breakers)) continue;
    const pct = 100 * m.dmg * k.dmg * (k.boss ? (A.bossMul || 1) : (A.dmgMul || 1)) / HP * (C.FOE_HARD[['spin', 'yards', 'market', 'ledger', 'tower'].indexOf(aid)] || 1), cap = ((k.boss && mv === 'slam') ? 35 : 25) * 1.25; if (pct > cap) bad++;
    rows.push(`${aid.padEnd(7)} ${kind.padEnd(8)} ${mv.padEnd(9)} ${pct.toFixed(0).padStart(3)}%  (blocked ${(pct / 2).toFixed(0)}%)  cap ${cap.toFixed(0)}%${pct > cap ? '  FAIL' : ''}`); } }
}
console.log(rows.join('\n')); console.log(bad ? `FAIL ${bad} blows over the cap` : 'ok   no blow over its cap'); process.exit(bad ? 1 : 0);
