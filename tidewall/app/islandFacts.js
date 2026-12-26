// What is new on an island, said in one line from the campaign table and the map, never invented: the island's name and the first
// difference from the island before it (a new ship kind, more ships, fewer castles). A Challenge round is a bonus island with no ships.
const S = 30;

/** "KelpmoorBay" -> "KELPMOOR BAY". */
export function prettyIsland(name) { return String(name).replace(/([a-z])([A-Z])/g, '$1 $2').toUpperCase(); }

/** The numbers of the island whose first round is `round`: its two waves' ships, two-sail ships and wave extras, battle seconds, castle count. */
export function islandNumbers(table, round, castles) {
  const a = table.for(round);
  if (a.kind !== 0) return { map: a.map, challenge: true, castles };
  const b = round + 1 <= table.count && table.for(round + 1).kind === 0 && table.for(round + 1).map === a.map ? table.for(round + 1) : a;
  return { map: a.map, challenge: false, last: round + 1 >= table.count, castles, w1: a.shipsBase, g1: a.twoSailShips, w2: b.shipsBase, g2: b.twoSailShips, battle: Math.round(b.battleTicks / S),
           fire: Math.max(a.fireships, b.fireships), gun: Math.max(a.gunboats, b.gunboats), serpent: a.serpent || b.serpent, iron: a.ironclad || b.ironclad, dread: a.dreadnought || b.dreadnought };
}

/** The one line for an arrival: what differs from `prev` (the island before it that had ships; null on the first), or null when nothing does. */
export function newHere(cur, prev) {
  if (cur.challenge) return 'Bonus island: no ships, just build';
  if (!prev) return cur.castles + ' castles to hold, ' + cur.w1 + ' ships in the first wave';
  if (cur.dread && !prev.dread) return 'The dreadnought, the boss, sails here';
  if (cur.serpent && !prev.serpent) return 'A sea serpent rises here';
  if (cur.iron && !prev.iron) return 'Ironclad ships: one more hit to sink';
  if (cur.gun > prev.gun) return prev.gun === 0 ? 'The first gunboat' : 'More gunboats';
  if (cur.fire > prev.fire) return prev.fire === 0 ? 'A fireship: it leaves burning pits' : 'More fireships';
  if (cur.castles <= 3 && cur.castles < prev.castles) return 'Small land: only ' + cur.castles + ' castles';
  if (cur.g1 > prev.g1) return prev.g1 === 0 ? 'Two ships now have two sails' : 'More ships now have two sails';
  if (cur.w2 > prev.w2) return cur.last ? 'The biggest fleet: ' + cur.w2 + ' ships' : 'A bigger fleet: ' + cur.w2 + ' ships in the second wave';
  if (cur.castles < prev.castles) return 'Small land: only ' + cur.castles + ' castles';
  if (cur.castles > prev.castles) return 'More land: ' + cur.castles + ' castles';
  if (cur.battle > prev.battle) return 'Longer battles: ' + cur.battle + ' seconds';
  return null;
}
