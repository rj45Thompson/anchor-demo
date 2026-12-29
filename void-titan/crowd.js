/* crowd.js - the lobby's strollers (RJ 12-13 "Make bots in lobby not stuipid looking. Make them more realistic fake users"): computer
   walkers with player names and heroes who wander between the shop doors, stop, look in, and now and then wave. They are scenery: not in
   the player count, not invitable, and they never write in the chat. No DOM and no THREE, so node tests it. */
export const NAMES = ['Nyx_77', 'kaito', 'Brannok', 'mira.v', 'DustyPete', 'Luma', 'ren_ok', 'Vex', 'JunoB', 'thatGuyAl', 'Sable', 'ozzie', 'Priya_s', 'mooncat', 'Hollis', 'zed42'];
export function makeCrowd({n = 6, doors, street, heroes, rnd = Math.random, way = (from, to) => to}) {   // way: the step round what stands in the street   // heroes: a count, or the list of hero indexes to dress from
  const pick = a => a[Math.floor(rnd() * a.length)];
  const wardrobe = Array.isArray(heroes) ? [...heroes] : null, dress = () => { if (!wardrobe) return Math.floor(rnd() * heroes); if (!wardrobe.length) wardrobe.push(...heroes); return wardrobe.splice(Math.floor(rnd() * wardrobe.length), 1)[0]; };   // no two alike
  const names = [...NAMES], take = () => names.splice(Math.floor(rnd() * names.length), 1)[0];
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  // the next place to go: mostly a shop door (stood a little off it), sometimes a stroll along the street
  const goal = () => rnd() < .7 ? (d => ({x: clamp(d.x + (rnd() - .5) * 2.4, -street.x, street.x), z: clamp(d.z + 1.7 + rnd() * 1.4, street.z0, street.z1), look: Math.PI}))(pick(doors))
    : {x: (rnd() * 2 - 1) * street.x * .8, z: clamp(-1 + rnd() * (street.z1 + 1), street.z0, street.z1), look: null};
  const list = Array.from({length: n}, (_, i) => { const g = goal(); return {id: 'bot' + i, name: take(), ch: dress(), x: g.x, z: g.z, f: g.look ?? rnd() * 6.28, m: 0, wait: rnd() * 4, to: null, speed: 2.4 + rnd() * 1.6, wave: 0}; });
  function step(dt) {
    for (const b of list) {
      if (b.wave > 0) b.wave -= dt;
      if (!b.to) { b.wait -= dt; b.m = 0; { const p = way(b, {x: b.x, z: b.z}); b.x = p.x; b.z = p.z; } if (b.wait <= 0) b.to = goal(); continue; }   // a walker standing still gives way too (review 1228)
      const dx = b.to.x - b.x, dz = b.to.z - b.z, d = Math.hypot(dx, dz);
      if (d < .2) { if (b.to.look != null) b.f = b.to.look; b.to = null; b.m = 0; b.wait = 2 + rnd() * 7; if (rnd() < .18) b.wave = 1.6; continue; }
      const s = Math.min(d, b.speed * dt), p = way(b, {x: b.x + dx / d * s, z: b.z + dz / d * s}); b.x = p.x; b.z = p.z; b.f = Math.atan2(dx, dz); b.m = 1;
    }
  }
  return {list, step};
}
