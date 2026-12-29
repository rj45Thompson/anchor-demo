// aaa-hub-npcs-clip: the hub's two sparring heroes keep their own space. View only (no THREE, no DOM), so node can test it.
// Use case. Actor: a player walking about the hub. Goal: never share a body with another hero.
//   1. The player walks into the bout -> the sparrers give way, never closer than GIVE, without jumping.
//   2. The player stands on the bout's spot -> both stand aside, the player between or beside them, not inside one.
//   3. The player leaves -> the bout goes back to its own place.
//   1a. The player walks straight through -> the sparrer steps round to the side instead of being carried ahead.
export const GIVE = 1.1, PAIR = 0.8;   // metres kept from a hero; metres kept between the two sparrers
const HOME = 2, ROUND = 3;             // step 3: share of the shove undone per second; step 1a: radians per second round a blocking hero

// homes: where the bout wants its two sparrers; offs: how far each is shoved off that, kept between frames; heroes: every hub avatar
export function giveWay(homes, offs, heroes, dt) {
  const at = homes.map((h, k) => ({x: h.x + offs[k].x * Math.max(0, 1 - HOME * dt), z: h.z + offs[k].z * Math.max(0, 1 - HOME * dt)}));
  const keep = (p, q, r, side) => {
    const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz); if (d >= r) return false;
    const ux = d > 1e-6 ? dx / d : side, uz = d > 1e-6 ? dz / d : 0; p.x = q.x + ux * r; p.z = q.z + uz * r; return true;
  };
  at.forEach((p, k) => {
    const side = k ? 1 : -1;
    for (const h of heroes) {
      if (!keep(p, h, GIVE, side)) continue;
      const ux = (p.x - h.x) / GIVE, uz = (p.z - h.z) / GIVE, bx = homes[k].x - h.x, bz = homes[k].z - h.z;
      if (ux * bx + uz * bz < 0) {   // the hero stands between the sparrer and its place: go round, the shorter way
        const a = (ux * bz - uz * bx > 1e-6 ? 1 : ux * bz - uz * bx < -1e-6 ? -1 : side) * ROUND * dt, c = Math.cos(a), s = Math.sin(a);
        p.x = h.x + (ux * c - uz * s) * GIVE; p.z = h.z + (ux * s + uz * c) * GIVE;
      }
    }
  });
  keep(at[1], at[0], PAIR, 1);
  for (const h of heroes) at.forEach((p, k) => keep(p, h, GIVE, k ? 1 : -1));   // a hero outranks the other sparrer
  at.forEach((p, k) => { offs[k].x = p.x - homes[k].x; offs[k].z = p.z - homes[k].z; });
  return at;
}

// review 1228 finding 4: the town's walkers go round the hero and each other. A step `to` is pushed out to KEEP metres from every other body.
export const KEEP = 1.1;
export function keepApart(self, to, others) {
  let x = to.x, z = to.z;
  for (let pass = 0; pass < 2; pass++) for (const o of others) { if (!o || o === self) continue; const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz); if (d < KEEP) { if (d < 1e-6) { z += KEEP; } else { x = o.x + dx / d * KEEP; z = o.z + dz / d * KEEP; } } }
  return {...to, x, z};
}
