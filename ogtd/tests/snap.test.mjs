// A snapshot (what a guest device or a phone-less second lane receives) carries every new creep kind and its fields intact.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../rules/sim.js';
import { pack, unpack, ease } from '../mp/snap.js';
import { newMatch } from '../rules/match.js';
import { TYPES, BOSSES } from '../rules/threat.js';

export const KINDS = [...Object.keys(TYPES).filter((k) => k !== 'grunt'), ...BOSSES.map((b) => b.id)];
export function stage(m) {
  const g = m.p[0];
  KINDS.forEach((type, i) => {
    const boss = type.startsWith('boss'), c = S.spawnCreep(g, { wave: 1, armor: 'fire', hp: 1000 + i, type, rank: boss ? 'boss' : i % 3 === 0 ? 'elite' : 'wave', spd: 1.1,
      fly: type === 'flyer' || type === 'bossWyrm', shield: type === 'warden' ? 400 : 0, aura: type === 'medic' || type === 'bossQueen', burrow: type === 'burrower', plate: type === 'brute' ? 30 : 0 });
    c.stunUntil = 1e9; c.x = 300 + i * 90; c.y = 700; if (type === 'burrower') c.hidden = true; if (type === 'warden') c.shield = 250;
  });
  return g;
}

test('SNAP-01 every new creep kind survives pack -> JSON -> unpack with type, rank, ward, aura and dive', () => {
  const m = newMatch({ kind: 'race' }); const g = stage(m);
  const wire = JSON.parse(JSON.stringify(pack(m, [[], []])));
  const guest = unpack(wire, null, true), q = guest.p[0].creeps;
  assert.equal(q.length, KINDS.length);
  for (const [i, type] of KINDS.entries()) {
    const a = g.creeps[i], b = q.find((x) => x.id === a.id);
    assert.equal(b.type, type); assert.equal(b.rank, a.rank); assert.equal(b.fly, a.fly); assert.equal(b.hidden, a.hidden); assert.equal(b.aura, a.aura);
    assert.equal(b.shield, Math.round(a.shield)); assert.equal(b.shieldMax, Math.round(a.shieldMax)); assert.equal(b.hp, Math.round(a.hp));
  }
  assert.ok(q.find((x) => x.type === 'burrower').hidden && q.find((x) => x.type === 'warden').shield === 250);
});
test('SNAP-02 an update keeps the same creep objects (so the view animates them) and eases them', () => {
  const m = newMatch({ kind: 'race' }); stage(m);
  const guest = unpack(JSON.parse(JSON.stringify(pack(m, [[], []]))), null, true), first = guest.p[0].creeps[0];
  m.p[0].creeps[0].x += 40;
  unpack(JSON.parse(JSON.stringify(pack(m, [[], []]))), guest, false);
  assert.equal(guest.p[0].creeps[0], first); ease(guest, 0.1); assert.ok(first.x > 300 && first.x < 340 + 1);
});
