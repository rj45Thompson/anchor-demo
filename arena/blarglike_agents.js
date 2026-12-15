// Agents for Dungeon Dive. Each takes a game and returns 'up' | 'down' | 'left' | 'right' (or 'restart').
(function (root) {
  'use strict';
  const R = root.BlargRules || (typeof require !== 'undefined' ? require('./blarglike_rules.js') : null);
  const DIRS = ['up', 'down', 'left', 'right'];

  function clone(g) {
    const c = Object.create(R.Game.prototype);
    Object.assign(c, g);
    c.rng = new R.GMRandom(0); c.rng.state = g.rng.state.slice(); c.rng.f = g.rng.f; c.rng.mask = g.rng.mask;
    c.ent = g.ent.map(r => r.slice());                 // the map itself only changes by replacement (a new floor)
    c.enemies = g.enemies.map(e => Object.assign({}, e));
    c.rooms = g.rooms;
    return c;
  }

  // The distance to the exit from every non-wall tile, worked out once per floor: a floor's map never changes
  // (a new floor is a new map), and the planner asks about thousands of positions on the same map each move.
  const exitField = new WeakMap();
  function exitDistance(g) {                          // steps to the exit through non-wall tiles
    let f = exitField.get(g.map);
    if (!f) {
      f = new Map(); let fr = [];
      for (let y = 0; y < g.map.length; y++) for (let x = 0; x < g.map[y].length; x++) if (g.map[y][x] === 'X') { f.set(x + ',' + y, 0); fr.push([x, y]); }
      for (let d = 1; fr.length; d++) {
        const nx = [];
        for (const [x, y] of fr) for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
          const row = g.map[y + dy]; if (!row || row[x + dx] === undefined || row[x + dx] === '#') continue;
          const k = (x + dx) + ',' + (y + dy); if (!f.has(k)) { f.set(k, d); nx.push([x + dx, y + dy]); }
        }
        fr = nx;
      }
      exitField.set(g.map, f);
    }
    const v = f.get(g.px + ',' + g.py);
    return v === undefined ? 99 : v;
  }
  function exitDistanceSlow(g) {                      // the original search, kept only to prove the field above matches it
    const seen = new Set([g.px + ',' + g.py]); let frontier = [[g.px, g.py]], d = 0;
    while (frontier.length) {
      const next = [];
      for (const [x, y] of frontier) {
        if (g.map[y][x] === 'X') return d;
        for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
          const k = (x + dx) + ',' + (y + dy);
          if (!seen.has(k) && g.map[y + dy][x + dx] !== '#') { seen.add(k); next.push([x + dx, y + dy]); }
        }
      }
      frontier = next; d++;
    }
    return 99;
  }

  // the planner: the game's own rules AND its random generator, so it knows where every butterfly will step.
  // Beam search 16 presses ahead, 48 kept, ranked by score (floor x nutrients), then battery, then nearness to
  // the exit. It is the ceiling for this game, not the Kaggle agent.
  function planner(g) {
    if (!(g.health > 0)) return 'restart';
    let beams = [{ g: clone(g), first: null }];
    const DEPTH = 16, WIDTH = 48;
    const val = b => b.g.score * 1000 + Math.max(0, b.g.health) * 10 - exitDistance(b.g);
    for (let d = 0; d < DEPTH; d++) {
      const next = [];
      for (const b of beams) {
        if (!(b.g.health > 0)) { next.push(b); continue; }
        for (const dir of DIRS) {
          const c = clone(b.g); const ev = c.step(dir);
          if (ev === 'wall') continue;                  // a bump only spends battery
          next.push({ g: c, first: b.first || dir });
        }
      }
      if (!next.length) break;
      for (const b of next) b.v = val(b);
      next.sort((a, b) => b.v - a.v);
      const seen = new Set(); beams = [];
      for (const b of next) {
        const k = b.g.floor + ':' + b.g.px + ',' + b.g.py + ':' + b.g.health + ':' + b.g.nutrients + ':' + b.g.enemies.length;
        if (seen.has(k)) continue; seen.add(k); beams.push(b);
        if (beams.length >= WIDTH) break;
      }
    }
    return beams[0].first || 'up';
  }

  // what the Kaggle agent does today (blarg_policy.py, ledger G130): breadth-first search to the nearest
  // butterfly or battery it can afford, else the stairs, a chase capped at 12 moves a floor - from the board alone
  function kaggle(g, mem) {
    if (!(g.health > 0)) return 'restart';
    if (mem.floor !== g.floor) { mem.floor = g.floor; mem.chase = 0; mem.gaveUp = false; }
    const dist = (sx, sy) => {
      const D = new Map([[sx + ',' + sy, 0]]); let fr = [[sx, sy]];
      while (fr.length) { const nx = []; for (const [x, y] of fr) for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const k = (x + dx) + ',' + (y + dy); if (!D.has(k) && g.map[y + dy][x + dx] !== '#') { D.set(k, D.get(x + ',' + y) + 1); nx.push([x + dx, y + dy]); } } fr = nx; }
      return D;
    };
    const dp = dist(g.px, g.py), ds = dist(g.exit[0], g.exit[1]);
    const budget = g.health - 1, at = (x, y) => x + ',' + y;
    let target = null;
    const flowers = g.enemies.map(e => [e.x, e.y]).filter(t => !mem.gaveUp && dp.has(at(...t)) && dp.get(at(...t)) <= 8 && dp.get(at(...t)) + ds.get(at(...t)) <= budget);
    const bats = [];
    for (let r = 0; r < R.H; r++) for (let c = 0; c < R.W; c++) if (g.ent[r][c] === 'A' && g.health <= 44 && dp.has(at(c, r)) && dp.get(at(c, r)) + ds.get(at(c, r)) <= budget + 6) bats.push([c, r]);
    const near = l => l.sort((a, b) => dp.get(at(...a)) - dp.get(at(...b)))[0];
    target = near(flowers) || near(bats) || null;
    if (target && flowers.length && target === flowers[0]) { mem.chase = (mem.chase || 0) + 1; if (mem.chase > 12) { mem.gaveUp = true; target = near(bats) || null; } }
    if (!target) target = g.exit;
    const dt = dist(target[0], target[1]);               // step to the neighbour that is nearer the target
    let best = null, bd = 1e9;
    for (const [dir, dx, dy] of [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]]) {
      const k = at(g.px + dx, g.py + dy);
      if (dt.has(k) && dt.get(k) < bd) { bd = dt.get(k); best = dir; }
    }
    return best || 'up';
  }

  root.BlargAgents = { planner, kaggle, clone, exitDistance, exitDistanceSlow };
  if (typeof module !== 'undefined') module.exports = root.BlargAgents;
})(typeof window !== 'undefined' ? window : globalThis);
