// Agents for Cave Defence. Each returns the frame's input: {cursor: {x, y} on the 960 x 540 screen, dig, send,
// build: [Q, W, E, R], pan: {r, d, l, u}} - the same controls a player has, nothing else.
(function (root) {
  'use strict';
  const R = root.CavebotsRules || (typeof require !== 'undefined' ? require('./cavebots_rules.js') : null);
  const L = R.LOOT, S = R.STATS;
  const idle = () => ({ cursor: { x: 480, y: 270 } });

  // value of digging a revealed mountain: bots first, then iron, building spots, free digs, stones
  const LOOT_VALUE = { [L.botTitan]: 100, [L.botRepair]: 60, [L.botGenerator]: 55, [L.botVanguard]: 50, [L.botPatrol]: 45, [L.botHarvester]: 40,
    [L.largeIron]: 35, [L.iron]: 25, [L.flat]: 30, [L.easyDig]: 12, [L.extraStones]: 10, [L.none]: 4 };

  // a screen point for a world point, or the pan that brings it into view
  function aim(B, p) {
    const sx = p.x - B.camera.offset.x, sy = p.y - B.camera.offset.y;
    // whole multiples of 3: on the competition's 1600 px page a logical pixel is 5/3 of a page pixel, so these map exactly
    if (sx >= 40 && sx <= 920 && sy >= 40 && sy <= 500) return { cursor: { x: 3 * Math.round(sx / 3), y: 3 * Math.round(sy / 3) } };
    return { cursor: { x: 480, y: 270 }, pan: { r: sx > 920, l: sx < 40, d: sy > 500, u: sy < 40 } };
  }

  // the builder: one decision every 20 frames - spend on the best affordable thing it can see
  function builder(B, mem) {
    mem.t = (mem.t || 0) + 1;
    if (!B.core || B.over) return idle();
    if (mem.pending) { const a = mem.pending; mem.pending = null; return a; }
    if (mem.t % 20 !== 0) return idle();
    // 1. building spots: a generator while energy income is low, else the second option (barricade / factory / turret)
    for (const t of B.hardTerrain) {
      if (t.building) continue;
      const want = B.energyRegen() < 2.5 ? 0 : 1;
      for (const i of [want, 1 - want]) {
        const s = t.buildOptions[i];
        if (B.energy >= s.energyCost && B.iron >= s.ironCost && B.stones >= s.stoneCost) {
          const a = aim(B, t.pos); if (a.pan) return a; a.build = [i === 0, i === 1, false, false]; return a;
        }
      }
    }
    // 2. factories: harvesters while iron income is thin, then patrols, vanguards, titans
    for (const u of B.playerUnits) {
      if (u.stats !== S.factory || u.order !== R.ORDER.none) continue;
      const harvesters = B.playerUnits.filter(x => x.stats === S.harvester).length;
      const order = harvesters < 2 ? [0, 1, 2, 3] : [3, 2, 1, 0];
      for (const i of order) {
        const s = [S.harvester, S.patrol, S.vanguard, S.titan][i];
        if (B.energy >= s.energyCost + 2 && B.iron >= s.ironCost && B.stones >= s.stoneCost) {
          const a = aim(B, u.pos); if (a.pan) return a; a.build = [0, 1, 2, 3].map(k => k === i); return a;
        }
      }
    }
    // 3. dig: the best-valued revealed mountain, nearest the core, if the core is not already on a dig
    if (B.core.order === R.ORDER.dig && !isZeroWp(B.core)) return idle();
    let best = null, bv = -1e9;
    for (const m of B.mountains.values()) {
      if (m.disposed || m.loot === L.unknown || !B.canDig(m)) continue;
      if (B.energy < 2 && m.loot !== L.easyDig) continue;
      const d = Math.hypot(m.pos.x - B.core.pos.x, m.pos.y - B.core.pos.y);
      const v = (LOOT_VALUE[m.loot] || 0) - d / 24 - (m.pos.x > B.core.pos.x + 64 ? 30 : 0);   // keep digging away from the mutants
      if (v > bv) { bv = v; best = m; }
    }
    if (best) { const a = aim(B, best.pos); if (a.pan) return a; a.dig = true; return a; }
    return idle();
  }
  const isZeroWp = u => u.waypoint.x === 0 && u.waypoint.y === 0;

  // what the Kaggle agent does on this game today: the shipped generic policy clicks a coarse grid of screen points
  // and presses the brief's keys - it never reads the cave. Here: a left click on a fixed sweep of points.
  function kaggle(B, mem) {
    mem.t = (mem.t || 0) + 1;
    if (mem.t % 30 !== 0) return idle();
    const k = (mem.t / 30) | 0, pts = [[480, 150], [420, 300], [540, 400], [300, 270], [660, 270], [480, 420]];
    const p = pts[k % pts.length];
    return { cursor: { x: p[0], y: p[1] }, dig: true };
  }

  root.CavebotsAgents = { builder, kaggle, aim };
  if (typeof module !== 'undefined') module.exports = root.CavebotsAgents;
})(typeof window !== 'undefined' ? window : globalThis);
