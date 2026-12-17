/* summonends.js - rj-ragdoll-summons: which of last frame's summons ran out of time. Snapshots carry no id, so a summon is the nearest one of
   the same kind and owner; only one that was nearly out of time counts (one removed early left with its owner and gets no body). */
export const NEAR_END = .35, NEAR_X = 1.2;
export function expired(prev, now) {
  const free = now.slice(), out = [];
  for (const p of prev.slice().sort((a, b) => b.t - a.t)) {
    let best = -1, d = NEAR_X;
    free.forEach((c, i) => { const e = Math.abs(c.x - p.x); if (c.k === p.k && c.own === p.own && c.t <= p.t + .05 && e < d) { d = e; best = i; } });
    if (best >= 0) free.splice(best, 1);
    else if (p.t < NEAR_END) out.push(p);
  }
  return out;
}