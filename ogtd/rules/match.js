// Two players, one match: each has their own lane, which is an ordinary sim game. Pure, like sim.js.
// The big screen (couch) or the room host (online) owns the match; phones and guests only send commands (ARC-02).
import * as S from './sim.js';

// Versus, after Line Tower Wars (REQUIREMENTS MP-04..MP-09): no waves, you send enemies at each other.
export const VERSUS = { gold: 65, income: 20, every: 10, lives: 25, maxAlive: 40, price: 0.2, pickEvery: 90, gap: 0.25 };
// cost, income, seconds until it can first be bought, seconds per restock, most in stock: the source's first tier.
// Health is the source's, times 70 to suit our towers. Names are ours.
export const LADDER = [
  ['Scamp', 5, 1, 25, 3, 32, 140, 1, 'nature', null],
  ['Sprinter', 10, 2, 40, 3, 32, 420, 2, 'fire', 'fast'],
  ['Shambler', 20, 3, 55, 5, 32, 910, 3, 'dark', null],
  ['Imp', 35, 5, 70, 5, 32, 1820, 4, 'water', null],
  ['Squire', 50, 6, 85, 5, 32, 2940, 5, 'earth', null],
  ['Raider', 70, 8, 100, 5, 32, 3990, 6, 'fire', null],
  ['Mender', 100, 11, 115, 5, 32, 5250, 7, 'nature', 'regen'],
  ['Lancer', 150, 15, 130, 5, 32, 6720, 8, 'light', null],
  ['Kite Rider', 200, 18, 145, 5, 16, 7350, 14, 'water', null, true],
  ['Ogre', 350, 32, 160, 5, 32, 12600, 25, 'earth', 'bulky'],
  ['Clockwork', 750, 25, 200, 5, 16, 15750, 20, 'dark', 'mechanical'],
  ['Stone Giant', 1000, 75, 250, 10, 8, 74200, 75, 'light', 'bulky'],
].map(([name, cost, income, unlock, restock, max, hp, bounty, armor, ability, fly]) => ({ name, cost, income, unlock, restock, max, hp, bounty, armor, ability, fly: !!fly }));

export function newMatch(opts = {}) {
  const o = { kind: 'race', mode: 'classic', diff: 'normal', express: false, seed: 1, ...opts };
  if (o.kind !== 'versus') {
    const lane = () => S.newGame({ mode: o.mode, diff: o.diff, express: o.express, seed: o.seed });
    return { v: 1, opts: o, t: 0, p: [lane(), lane()], over: null };
  }
  const lane = () => {
    const g = S.newGame({ mode: 'maze', seed: o.seed, versus: true, price: VERSUS.price });
    Object.assign(g, { phase: 'versus', timer: 0, gold: VERSUS.gold, lives: VERSUS.lives, startLives: VERSUS.lives, picks: 1 });
    return g;
  };
  const shop = () => LADDER.map((d) => ({ stock: 0, t: d.unlock }));
  return { v: 1, opts: o, t: 0, p: [lane(), lane()], over: null,
    income: [VERSUS.income, VERSUS.income], payIn: VERSUS.every, pickIn: VERSUS.pickEvery, shop: [shop(), shop()], queue: [[], []], gap: [0, 0] };
}

// MP-02: everyone gets the same waves; the first to clear the current wave starts the countdown for everybody.
function raceTick(m) {
  for (const a of m.p) {
    if (a.phase !== 'break') continue;
    for (const b of m.p) {
      if (b === a || b.phase !== 'wave' || b.wave !== a.wave) continue;
      b.phase = 'break'; b.timer = a.timer;
      b.events.push({ e: 'break', n: b.wave + 1 });
    }
  }
}

// END-06: it is over when nobody can change the winner. Most waves cleared, then enemies beaten, then lives.
function raceResult(m) {
  const [a, b] = m.p, out = (g) => g.phase === 'lost', fin = (g) => out(g) || g.won;
  const settled = (fin(a) && fin(b)) || (out(a) && b.completed > a.completed) || (out(b) && a.completed > b.completed);
  if (!settled) return null;
  for (const [key, why] of [['completed', 'waves'], ['kills', 'kills'], ['lives', 'lives']]) {
    if (a[key] !== b[key]) return { winner: a[key] > b[key] ? 0 : 1, why };
  }
  return { winner: -1, why: 'even' };
}

// How many of one player's enemies are still out: walking, or waiting at the other player's gate.
export function sentAlive(m, seat) {
  return m.queue[seat].length + m.p[1 - seat].creeps.filter((c) => c.kind === 'sent' && c.owner === seat && !c.dead && !c.gone).length;
}

function versusTick(m) {
  const DT = S.DT;
  m.payIn -= DT;
  if (m.payIn <= 1e-9) {
    m.payIn += VERSUS.every;
    m.p.forEach((g, i) => { g.gold += m.income[i]; g.events.push({ e: 'income', gold: m.income[i] }); });
  }
  m.pickIn -= DT;
  if (m.pickIn <= 1e-9) {
    m.pickIn += VERSUS.pickEvery;
    for (const g of m.p) { g.picks++; g.events.push({ e: 'pick' }); }
  }
  for (const shop of m.shop) shop.forEach((s, k) => {
    s.t -= DT;
    if (s.t > 1e-9) return;
    if (s.stock < LADDER[k].max) { s.stock++; s.t += LADDER[k].restock; } else s.t = 0;
  });
  for (const i of [0, 1]) {
    m.gap[i] -= DT;
    if (m.gap[i] > 1e-9 || !m.queue[i].length) continue;
    m.gap[i] = VERSUS.gap;
    const d = LADDER[m.queue[i].shift()];
    S.spawnCreep(m.p[1 - i], { wave: 0, kind: 'sent', owner: i, armor: d.armor, ability: d.ability, hp: d.hp, bounty: d.bounty, fly: d.fly });
  }
}

export function stepMatch(m) {
  if (m.over) return m;
  m.t += S.DT;
  if (m.opts.kind !== 'versus') {
    for (const g of m.p) S.step(g);
    raceTick(m);
    m.over = raceResult(m);
    return m;
  }
  versusTick(m);
  m.p.forEach((g, i) => {
    const from = g.events.length, lives = g.lives;
    S.step(g);
    // MP-08: each enemy that got through took a life from this player and gives it to the sender
    let stolen = 0;
    for (let k = from; k < g.events.length; k++) if (g.events[k].e === 'leak' && g.events[k].owner === 1 - i) stolen++;
    stolen = Math.min(stolen, lives);
    const thief = m.p[1 - i];
    if (stolen && thief.phase !== 'lost') { thief.lives += stolen; thief.events.push({ e: 'stole', n: stolen }); }
  });
  const out = m.p.map((g) => g.phase === 'lost');
  if (out[0] || out[1]) m.over = { winner: out[0] && out[1] ? -1 : out[0] ? 1 : 0, why: 'lives0' };
  return m;
}

function send(m, seat, k) {
  const g = m.p[seat], d = LADDER[k], s = m.shop && m.shop[seat][k];
  if (m.opts.kind !== 'versus' || !d) return { ok: false, why: 'unknown' };
  if (s.stock < 1) return { ok: false, why: 'stock' };
  if (g.gold < d.cost) return { ok: false, why: 'gold' };
  if (sentAlive(m, seat) >= VERSUS.maxAlive) return { ok: false, why: 'crowd' };
  if (s.stock === d.max) s.t = d.restock;
  s.stock--; g.gold -= d.cost; m.income[seat] += d.income; m.queue[seat].push(k);
  return { ok: true };
}

export function matchCommand(m, seat, c) {
  const g = m.p[seat];
  if (!g || m.over) return { ok: false, why: m.over ? 'over' : 'seat' };
  if (c.c === 'send') return send(m, seat, c.k);
  const r = S.command(g, c);
  if (r.ok && c.c === 'call') for (const b of m.p) if (b !== g && b.phase === 'break' && b.wave === g.wave) b.timer = 0;
  return r;
}
