// A match on the wire: what the other device needs to draw both lanes and offer the right buttons, and no more.
import * as S from '../rules/sim.js';

const r = (x) => Math.round(x * 10) / 10;
function packLane(g, events) {
  const o = {
    gold: g.gold, lives: g.lives, startLives: g.startLives, picks: g.picks, picksUsed: g.picksUsed, essence: g.essence, elem: g.elem,
    last: g.last, order: g.order, wave: g.wave, phase: g.phase, timer: r(g.timer), t: r(g.t), completed: g.completed, won: g.won, kills: g.kills, interest: { ...g.interest, t: r(g.interest.t) },
    opts: g.opts, ev: events,
    c: g.creeps.map((c) => [c.id, Math.round(c.x), Math.round(c.y), Math.round(c.hp), Math.round(c.max), c.armor, c.ability || 0, c.kind, c.element || 0, c.fly ? 1 : 0, c.down > 0 ? 1 : 0, Math.round(c.speed), c.leg, c.owner ?? -1, c.immuneUntil > g.t ? 1 : 0, Object.values(c.slows).some((s) => s.until > g.t) ? 1 : 0, c.type || 0, c.rank === 'wave' ? 0 : c.rank, Math.round(c.shield), Math.round(c.shieldMax), c.hidden ? 1 : 0, c.aura ? 1 : 0]),
    tw: g.towers,
    sh: g.shots.map((s) => [s.id, s.type, Math.round(s.x), Math.round(s.y), Math.round(s.tx), Math.round(s.ty), Math.round(s.x0), Math.round(s.y0), s.el]),
    ar: g.areas.filter((a) => a.kind === 'pool' || a.kind === 'tornado' || a.kind === 'burn').map((a) => [a.kind, Math.round(a.x), Math.round(a.y), a.r, a.el]),
  };
  if (g.board.kind === 'maze') o.occ = g.board.occ.join('');
  return o;
}
function unpackLane(o, g, fresh) {
  if (!g || fresh) g = S.newGame(o.opts);
  const { ev, c, tw, sh, ar, occ, ...rest } = o;
  Object.assign(g, rest);
  g.events.push(...ev);
  if (occ !== undefined && occ !== g.board.occ.join('')) { g.board.occ = [...occ].map(Number); g.board.ver++; }
  const old = new Map(g.creeps.map((q) => [q.id, q]));
  g.creeps = c.map(([id, x, y, hp, max, armor, ability, kind, element, fly, down, speed, leg, owner, immune, slowed, type, rank, shield, shieldMax, hidden, aura]) => {
    const q = old.get(id) || { id, x, y };
    if (Math.abs(q.x - x) + Math.abs(q.y - y) > 600) { q.x = x; q.y = y; }
    return Object.assign(q, { to: [x, y], hp, max, armor, ability: ability || null, kind, element: element || null, fly: !!fly, down, speed, leg, owner, dead: false, gone: false,
      immuneUntil: immune ? Infinity : 0, slows: slowed ? { s: { until: Infinity } } : {}, type: type || null, rank: rank || 'wave', shield: shield || 0, shieldMax: shieldMax || 0, hidden: !!hidden, aura: !!aura });
  });
  g.towers = tw;
  const oldShots = new Map(g.shots.map((q) => [q.id, q]));
  g.shots = sh.map(([id, type, x, y, tx, ty, x0, y0, el]) => Object.assign(oldShots.get(id) || { id, x, y }, { type, to: [x, y], tx, ty, x0, y0, el }));
  g.areas = ar.map(([kind, x, y, rr, el]) => ({ kind, x, y, r: rr, el }));
  return g;
}

export function pack(m, events) {
  const o = { v: 1, opts: m.opts, t: r(m.t), over: m.over, p: m.p.map((g, i) => packLane(g, events[i])) };
  if (m.opts.kind === 'versus') Object.assign(o, { income: m.income, payIn: r(m.payIn), pickIn: r(m.pickIn), shop: m.shop.map((s) => s.map((x) => ({ stock: x.stock, t: r(x.t) }))), queue: m.queue });
  return o;
}
export function unpack(o, m, fresh) {
  const out = m && !fresh ? m : { v: 1, p: [null, null] };
  const { p, ...rest } = o;
  Object.assign(out, rest);
  out.p = p.map((lane, i) => unpackLane(lane, out.p[i], fresh));
  return out;
}
// between snapshots, walk everything towards where it was last seen
export function ease(m, dt) {
  const k = 1 - Math.exp(-12 * dt);
  for (const g of m.p) {
    g.t += dt;
    for (const list of [g.creeps, g.shots]) for (const q of list) if (q.to) { q.x += (q.to[0] - q.x) * k; q.y += (q.to[1] - q.y) * k; }
  }
}
