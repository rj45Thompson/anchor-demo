// Agents for Space Bounty. Each sets game.input = {up, down, left, right, mx, my, fire} once per frame.
(function (root) {
  'use strict';
  const A = root.AsteroidRules || (typeof require !== 'undefined' ? require('./asteroid_rules.js') : null);
  const hostile = g => g.entities.filter(e => (e.type === '' || e.type === 'boss') && e.collider);
  const COMBOS = [];
  for (const h of [-1, 0, 1]) for (const v of [-1, 0, 1]) COMBOS.push({ left: h < 0, right: h > 0, up: v < 0, down: v > 0 });

  function nearest(g, list) {
    const p = g.player; let best = null, bd = 1e9;
    for (const e of list) { if (e.x > A.VW - 10 || e.x < 10) continue; const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < bd) { bd = d; best = e; } }
    return [best, bd];
  }
  // where an enemy will be after k frames (it moves 3 px a frame left, then its path sets y)
  function enemyAt(e, k) { const x = e.x - 3 * k; return e.move ? e.move({ x, y: e.y }) : { x, y: e.y }; }

  // the ceiling: exact positions and velocities, lead aim, and a 30-frame dodge over the 9 key combinations
  function pilot(g) {
    const p = g.player, inp = { up: false, down: false, left: false, right: false, mx: p.x + 200, my: p.y, fire: false };
    if (!g.world || p.waitingForRespawn) { g.input = inp; return; }
    const foes = hostile(g), [tgt] = nearest(g, foes);
    if (tgt) {                                                  // lead: bullets fly 15 px a frame from 35 px out
      let k = Math.hypot(tgt.x - p.x, tgt.y - p.y) / 15;
      for (let i = 0; i < 3; i++) { const q = tgt.type === 'boss' ? tgt : enemyAt(tgt, k); k = Math.max(0, (Math.hypot(q.x - p.x, q.y - p.y) - 35) / 15); }
      const q = tgt.type === 'boss' ? tgt : enemyAt(tgt, k); inp.mx = q.x; inp.my = q.y; inp.fire = true;
    }
    const shots = g.entities.filter(e => e.type === 'bullet' && e.owner === 'enemy');
    const vel = p.getVel(); let best = null, bv = -1e9;
    for (const c of COMBOS) {
      let x = p.x, y = p.y, vx = vel.x, vy = vel.y, worst = 1e9;
      for (let k = 1; k <= 30; k++) {
        let ax = (c.right ? 1.5 : 0) - (c.left ? 1.5 : 0), ay = (c.down ? 1.5 : 0) - (c.up ? 1.5 : 0);
        const sp = Math.hypot(vx, vy); if (sp > 0) { const s = 0.1 * 0.05 * sp * sp; ax -= vx / sp * s; ay -= vy / sp * s; }
        vx += ax; vy += ay; const m = Math.hypot(vx, vy); if (m > 7.5) { vx *= 7.5 / m; vy *= 7.5 / m; }
        x = Math.min(A.VW - 50, Math.max(50, x + vx)); y = Math.min(A.VH - 50, Math.max(50, y + vy));
        for (const b of shots) { const d = Math.hypot(b.x + b.vx * k - x, b.y + b.vy * k - y) - 40; if (d < worst) worst = d; }
        for (const e of foes) { const q = e.type === 'boss' ? e : enemyAt(e, k); const d = Math.hypot(q.x - x, q.y - y) - (e.type === 'boss' ? 135 : 70); if (d < worst) worst = d; }
      }
      const centre = -Math.hypot(x - 560, y - A.VH / 2) * 0.01;      // with room to dodge, sit left of centre
      const v = Math.min(worst, 120) + centre;
      if (v > bv) { bv = v; best = c; }
    }
    Object.assign(inp, best);
    g.input = inp;
  }

  // the Kaggle agent's shooter mode today (play_agent.py): aim at the nearest enemy, fire held, and steer away
  // from it once it is closer than 45 px of its 400 px wide view (216 px here)
  function kaggle(g) {
    const p = g.player, inp = { up: false, down: false, left: false, right: false, mx: p.x + 200, my: p.y, fire: true };
    const [tgt, d] = nearest(g, hostile(g));
    if (tgt) {
      inp.mx = tgt.x; inp.my = tgt.y;
      if (d < 216) { const ax = p.x - tgt.x, ay = p.y - tgt.y;
        if (Math.abs(ax) > Math.abs(ay)) { inp.right = ax > 0; inp.left = ax <= 0; } else { inp.down = ay > 0; inp.up = ay <= 0; } }
    }
    g.input = inp;
  }

  root.AsteroidAgents = { pilot, kaggle };
  if (typeof module !== 'undefined') module.exports = root.AsteroidAgents;
})(typeof window !== 'undefined' ? window : globalThis);
