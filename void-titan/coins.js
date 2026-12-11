// COINS (RJ 12-10 "tons of coins jumping out and a pickup indicator"). The shop's currency is GOLD (hero.gold, moba.js RATE): a coin is gold
// made visible, not a second currency. Everything a hero earns (damage dealt, kills, a phase break, the boss kill) goes through earn() in sim.js
// into coinEarn() here: whole gold becomes physical coins (1 gold each, or a few merged when a shower would pass the cap), the sub-gold rest waits
// in the hero's purse (h.cp). A coin is picked up by its OWNER walking close (h.gold += value, h.cn += value); a coin nobody picks up is banked
// into its owner's gold when its 10 s run out or when the fight ends, so the old gold balance never shrinks. CPU heroes and downed heroes
// bank at once (no coins drawn for them).
// The sim is authoritative and online-safe: spawns and pickups are fx events ('cs', 'cp', 'cf') the room server already forwards; the
// view (coins3d.js) steps the same fixed-step physics from the spawn numbers. The random numbers come from a seeded generator in the state
// (S.cs), not Math.random, so the same fight and the same inputs drop the same coins.
export const COIN = {life: 10, cap: 300, R: .28, G: 28, DT: 1 / 60, B: .5, W: 10.6, pickX: 1.5, pickLo: -.4, pickHi: 3.2, perStep: 3, blink: 2};

// mulberry32 on the state's own counter
export function crand(S) {
 S.cs = (S.cs + 0x6D2B79F5) | 0; let t = S.cs;
 t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61);
 return ((t ^ t >>> 14) >>> 0) / 4294967296}

// the highest surface a coin falling from y0 to y1 (its CENTRE minus the radius, done by the caller) lands on: the walkway (0) or a platform top
export function surfaceOf(plats) {
 return (x, y0, y1) => {
  let best = y0 >= -1e-4 && y1 <= 0 ? 0 : null;
  for (const p of plats) if (x >= p[0] && x <= p[1] && p[2] <= y0 + 1e-4 && p[2] >= y1 && (best == null || p[2] > best)) best = p[2];
  return best}}

// one coin through dt seconds, in fixed 1/60 s steps so the sim and the view draw the same path. c: {x,y,vx,vy,acc,age,rest}
export function stepCoin(c, dt, land) {
 c.age += dt; if (c.rest) return;
 c.acc += dt;
 while (c.acc >= COIN.DT) {
  c.acc -= COIN.DT;
  const y0 = c.y;
  c.vy -= COIN.G * COIN.DT; c.x += c.vx * COIN.DT; c.y += c.vy * COIN.DT;
  if (c.x < -COIN.W) {c.x = -COIN.W; c.vx = Math.abs(c.vx) * .5} else if (c.x > COIN.W) {c.x = COIN.W; c.vx = -Math.abs(c.vx) * .5}
  if (c.vy <= 0) {
   const top = land(c.x, y0 - COIN.R, c.y - COIN.R);
   if (top != null) {
    c.y = top + COIN.R;
    if (-c.vy < 2.4) {c.vy = 0; c.vx = 0; c.rest = true; return}
    c.vy = -c.vy * COIN.B; c.vx *= .78}}}}

// how the coins of one kind leave the spot: sideways speed, upward speed range, the most coins one event may draw
const KIND = {
 hit: {vx: 5, vy: [6, 11], max: 60},        // a hit on the boss spills at its contact point
 mob: {vx: 4.5, vy: [6, 10], max: 60},      // a minion's burst
 fountain: {vx: 3.5, vy: [13, 19], max: 80},   // a boss phase break
 shower: {vx: 9.5, vy: [5, 17], max: 240},     // the boss kill
 finale: {vx: 7.5, vy: [12, 21], max: 40},   // UC-SBF24 2: the boss-death finale, high wide arcs (at.n = the coins of this wave)
 self: {vx: 2.5, vy: [5, 8], max: 20}};     // gold with no place (a heal): from the hero

// whole gold -> coins of `amount` in total, at `at`={x,y,k}, owned by h. Merges values (never loses any) when the kind's max or the cap bind.
export function dropCoins(S, h, amount, at, land) {
 const K = KIND[at.k] || KIND.self;
 let n = Math.min(amount, at.n || Infinity, K.max, Math.max(1, Math.floor(COIN.cap * .9 / Math.max(1, S.heroes.length))));
 while (S.coins.length + n > COIN.cap) {const o = S.coins.shift(); bank(S, o)}   // the oldest coin is banked to make room
 const base = Math.floor(amount / n), rem = amount - base * n, flat = [];
 for (let i = 0; i < n; i++) {
  const s = (crand(S) * 2 - 1), c = {id: S.cid++, o: h.id, v: base + (i < rem ? 1 : 0), x: at.x + s * .4, y: at.y, vx: (crand(S) * 2 - 1) * K.vx, vy: K.vy[0] + crand(S) * (K.vy[1] - K.vy[0]), acc: 0, age: 0, rest: false};
  c.x = Math.max(-COIN.W, Math.min(COIN.W, c.x)); S.coins.push(c);
  flat.push(c.id, +c.x.toFixed(3), +c.y.toFixed(3), +c.vx.toFixed(3), +c.vy.toFixed(3), c.v)}
 S.fx.push(['cs', h.id, flat])}

// gold earned (already multiplied by mods) -> purse -> coins. CPU and downed heroes bank at once.
export function coinEarn(S, h, a, at, land) {
 if (!(a > 0)) return;
 if (h.cpu || h.down || S.phase !== 'play') {h.gold += a; return}
 h.cp = (h.cp || 0) + a;
 const w = Math.floor(h.cp + 1e-9); if (w < 1) return;
 h.cp -= w;
 dropCoins(S, h, w, at || {x: h.x, y: h.y + 1.6, k: 'self'}, land)}

function bank(S, c) {const h = S.heroes.find(o => o.id === c.o); if (h) h.gold += c.v}

// every step of a fight: age and move the coins, bank the old ones, let each owner pick up what is near
export function coinsStep(S, dt, land) {
 if (!S.coins.length) return;
 const picked = new Map();
 for (let i = S.coins.length - 1; i >= 0; i--) {
  const c = S.coins[i]; stepCoin(c, dt, land);
  if (c.age >= COIN.life) {S.coins.splice(i, 1); bank(S, c); continue}
  const h = S.heroes.find(o => o.id === c.o);
  if (!h || h.down || h.cpu) continue;
  const dy = c.y - h.y;
  if (Math.abs(c.x - h.x) <= COIN.pickX && dy >= COIN.pickLo && dy <= COIN.pickHi) {
   const g = picked.get(h.id) || (picked.set(h.id, {h, ids: [], v: 0}), picked.get(h.id));
   if (g.ids.length < COIN.perStep) {g.ids.push(c.id); g.v += c.v; S.coins.splice(i, 1); h.gold += c.v; h.cn = (h.cn || 0) + c.v}}}
 for (const g of picked.values()) S.fx.push(['cp', g.h.id, g.ids, g.v])}

// the fight left 'play' (win, loss, restart): every live coin is banked, drawn flying to its owner
export function coinsFlush(S) {
 if (!S.coins.length) return;
 const out = [];
 for (const c of S.coins) {bank(S, c); out.push(c.id, c.o)}
 S.coins.length = 0; S.fx.push(['cf', out])}
