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

  // REWINDER (RJ 11-30: "a fast forward rewind mechanism to make each frame optimal"): every `every` frames, list
  // the actions worth trying now - wait, the best digs, each affordable build, each factory order - and for each one
  // save the battle, play it `horizon` seconds into the future (the builder playing on after the first action),
  // score the future, rewind. Take the action whose future scored best. Receding-horizon search with rollouts
  // (model-predictive control; Monte Carlo rollouts with a default policy, Tesauro and Galperin 1996). It reads the
  // exact rules, so it is a ceiling for teaching the Kaggle agent, never a policy that could ship.
  function candidates(B) {
    const out = [{ name: 'wait', act: null }];
    const digs = [];
    for (const m of B.mountains.values()) {
      if (m.disposed || m.loot === L.unknown || !B.canDig(m)) continue;
      if (B.energy < 2 && m.loot !== L.easyDig) continue;
      digs.push([(LOOT_VALUE[m.loot] || 0) - Math.hypot(m.pos.x - B.core.pos.x, m.pos.y - B.core.pos.y) / 24, m]);
    }
    digs.sort((a, b) => b[0] - a[0]);
    for (const [, m] of digs.slice(0, 6)) out.push({ name: 'dig', target: m.pos, kind: 'dig' });
    for (const t of B.hardTerrain) {
      if (t.building) continue;
      t.buildOptions.forEach((s, i) => { if (B.energy >= s.energyCost && B.iron >= s.ironCost && B.stones >= s.stoneCost) out.push({ name: 'build ' + s.name, target: t.pos, kind: 'build', i }); });
    }
    for (const u of B.playerUnits) {
      if (u.stats !== S.factory || u.order !== R.ORDER.none) continue;
      [S.harvester, S.patrol, S.vanguard, S.titan].forEach((s, i) => { if (B.energy >= s.energyCost && B.iron >= s.ironCost && B.stones >= s.stoneCost) out.push({ name: 'make ' + s.name, target: u.pos, kind: 'build', i }); });
    }
    return out;
  }
  function inputFor(B, c) {                                 // the click / key that performs a candidate, or a pan towards it
    if (!c.target) return idle();
    const a = aim(B, c.target); if (a.pan) return a;
    if (c.kind === 'dig') a.dig = true; else a.build = [0, 1, 2, 3].map(k => k === c.i);
    return a;
  }
  function futureValue(B) {
    if (B.over) return B.over.victory ? 1e7 - B.time * 1000 : -1e7 + B.time * 1000;
    let v = (B.core ? B.core.health : 0) * 20;
    for (const u of B.playerUnits) v += 40 + u.stats.botPriority * 15 + u.health * 0.5 + (u.stats.weapon ? 60 : 0);
    v += B.iron * 4 + B.stones * 3 + B.energy * 2;
    if (B.creepBase) v += (B.creepBase.stats.maxHealth - B.creepBase.health) * 8;
    if (B.core) for (const c of B.creeps) { const d = Math.hypot(c.pos.x - B.core.pos.x, c.pos.y - B.core.pos.y); if (d < 320) v -= (320 - d) * 0.6; }
    return v;
  }
  function rewinder(B, mem, opts) {
    opts = opts || {};
    const every = opts.every || 60, horizon = Math.round((opts.horizon || 15) * 60);
    mem.t = (mem.t || 0) + 1;
    if (!B.core || B.over) return idle();
    if (mem.plan && mem.plan.length) return mem.plan.shift();
    if (mem.t % every !== 0) return idle();
    let best = null, bv = -Infinity;
    for (const c of candidates(B)) {
      const F = B.clone(), fm = { t: 0 };
      let first = inputFor(F, c), steps = 0;
      while (!F.over && steps < horizon) {
        const inp = first || builder(F, fm); first = (first && first.pan && steps < 120) ? inputFor(F, c) : null;
        F.update(1 / 60, inp); steps++;
      }
      const v = futureValue(F);
      if (v > bv) { bv = v; best = c; }
    }
    mem.choice = best && best.name;
    const inp = inputFor(B, best);
    if (inp.pan) mem.plan = [];                           // pan this frame, re-aim on the next decision
    return inp;
  }

  root.CavebotsAgents = { builder, kaggle, rewinder, aim };
  if (typeof module !== 'undefined') module.exports = root.CavebotsAgents;
})(typeof window !== 'undefined' ? window : globalThis);
