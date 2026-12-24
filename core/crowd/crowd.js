// core/crowd/crowd.js: where n foes stand round one hero, and which of them may attack. Plain ES module, no imports, works in 2D (x, z).
// Slots on a ring round the hero, a second ring when the first is full, slots that fall outside the room are dropped (so a hero in a corner
// is not surrounded by foes standing in the wall), foes keep their slot while the hero moves (no swapping), and at most `maxAttackers` attack at
// once, one start every `gap` seconds, longest waiting first. A foe behind the hero waits; after `behindWait` seconds it may go anyway.
//
//   const crowd = new Crowd({ring: 1.4, maxAttackers: 1, bounds: {minX, maxX, minZ, maxZ}});
//   each frame:  crowd.update(dt, {x, z, face: angleInRadians | -1 | 1}, [{id, x, z, attacking}, ...]);
//                const o = crowd.of(foe.id);   // {x, z: where to stand, slot, ring, behind, mayAttack, waited}
//   when a foe starts its attack:  crowd.started(foe.id)

export class Crowd {
  constructor({ring = 1.4, rings = 2, slots = 8, foeRadius = 0.3, maxAttackers = 1, gap = 0.6, behindArc = 120, behindWait = 3, arrive = 0.5, bounds = null} = {}) {
    Object.assign(this, {ring, rings, slots, foeRadius, maxAttackers, gap, behindArc, behindWait, arrive, bounds});
    this.out = new Map(); this.slotOf = new Map(); this.waited = new Map(); this.lastStart = -1e9; this.t = 0; this.ticket = 0;
  }
  _inside(x, z) { const b = this.bounds, r = this.foeRadius; return !b || (x >= b.minX + r && x <= b.maxX - r && z >= b.minZ + r && z <= b.maxZ - r); }
  /** the slot positions round the hero that are inside the room: [{key, x, z, ring, a}] */
  slotsFor(hero) {
    const out = [];
    for (let r = 0; r < this.rings; r++) {
      const radius = this.ring * (1 + r * 0.85), n = this.slots + r * 4, off = r * Math.PI / n;
      for (let i = 0; i < n; i++) {
        const a = off + i * 2 * Math.PI / n, x = hero.x + Math.cos(a) * radius, z = hero.z + Math.sin(a) * radius;
        if (this._inside(x, z)) out.push({key: r * 100 + i, x, z, ring: r, a});
      }
    }
    return out;
  }
  update(dt, hero, foes) {
    this.t += dt;
    const face = typeof hero.face === 'number' && Math.abs(hero.face) !== 1 ? hero.face : (hero.face < 0 ? Math.PI : 0), slots = this.slotsFor(hero), free = new Map(slots.map((s) => [s.key, s]));
    const mine = new Set(foes.map((f) => f.id));
    for (const id of [...this.slotOf.keys()]) if (!mine.has(id)) { this.slotOf.delete(id); this.waited.delete(id); this.out.delete(id); }
    // keep each foe's slot while it is still valid and nobody else holds it
    const need = [];
    for (const f of foes) { const k = this.slotOf.get(f.id); if (k !== undefined && free.has(k)) free.delete(k); else { this.slotOf.delete(f.id); need.push(f); } }
    // the rest take the nearest free slots, inner ring first (an outer slot only when the inner ring is full), nearest pair first
    const taken = new Set(), done = new Set();
    for (let r = 0; r < this.rings; r++) {
      const pairs = [];
      for (const f of need) if (!done.has(f.id)) for (const s of free.values()) if (s.ring === r) pairs.push([Math.hypot(f.x - s.x, f.z - s.z), f, s]);
      pairs.sort((p, q) => p[0] - q[0] || p[1].id - q[1].id || p[2].key - q[2].key);
      for (const [, f, s] of pairs) if (!done.has(f.id) && !taken.has(s.key)) { this.slotOf.set(f.id, s.key); done.add(f.id); taken.add(s.key); }
    }
    // an inner slot that is free pulls in the nearest foe waiting on an outer ring
    const slotRing = new Map(slots.map((s) => [s.key, s.ring]));
    for (const s of slots) {
      if (s.ring !== 0) continue;
      const held = [...this.slotOf.values()].includes(s.key); if (held) continue;
      let best = null, bd = 1e9;
      for (const f of foes) { const k = this.slotOf.get(f.id); if (k === undefined || slotRing.get(k) === 0 || isBusy(f)) continue; const d = Math.hypot(f.x - s.x, f.z - s.z); if (d < bd) { bd = d; best = f; } }
      if (best) this.slotOf.set(best.id, s.key);
    }
    const byKey = new Map(slots.map((s) => [s.key, s]));
    const isBusy = (f) => f.attacking === true || f.attacking > 0;   // true, or a number of seconds left
    let busy = 0; for (const f of foes) if (isBusy(f)) busy++;
    const ready = [];
    for (const f of foes) {
      const s = byKey.get(this.slotOf.get(f.id)) || {x: hero.x, z: hero.z, ring: 9, a: 0};   // no slot left: stand on the hero's spot is wrong, so hold back at the outer ring below
      const to = Math.atan2(f.z - hero.z, f.x - hero.x), d = Math.abs(Math.atan2(Math.sin(to - face), Math.cos(to - face)));
      const behind = d > Math.PI - (this.behindArc * Math.PI / 360);
      const here = Math.hypot(f.x - s.x, f.z - s.z) <= this.arrive && Math.hypot(f.x - hero.x, f.z - hero.z) <= this.ring * 1.6;
      const waited = isBusy(f) ? 0 : (this.waited.get(f.id) || 0) + (here ? dt : 0); this.waited.set(f.id, waited);
      const o = {x: s.x, z: s.z, slot: this.slotOf.get(f.id), ring: s.ring, behind, mayAttack: false, waited};
      if (here && !isBusy(f) && s.ring === 0 && (!behind || waited >= this.behindWait)) ready.push({f, o});
      this.out.set(f.id, o);
    }
    if (busy < this.maxAttackers && this.t - this.lastStart >= this.gap) {
      ready.sort((p, q) => (p.o.behind - q.o.behind) || (q.o.waited - p.o.waited) || (p.f.id - q.f.id));   // front first, longest waiting first
      for (const r of ready.slice(0, this.maxAttackers - busy)) r.o.mayAttack = true;
    }
    return this.out;
  }
  of(id) { return this.out.get(id); }
  /** Tell it a foe began its attack (starts the gap timer, resets that foe's waiting). */
  started(id) { this.lastStart = this.t; this.waited.set(id, 0); const o = this.out.get(id); if (o) o.mayAttack = false; }
}
