// THE BIG ROCK: a world about fifteen times the small one, and a base to hold. Rules only, no DOM (minebot/checks/base-balance.mjs plays it in node).
// The robot is still driven by its rule list (game.js drive); what is new: places to dig that the PLAYER picks, four ores that are the building
// material, rails, four sides of the base to build on with one tap, waves that announce the side they come from, and a boss.
// Units are game.js units; the base stays at BASE, the world reaches from about -760 to +1420 across and -480 to +760 down.
import {BASE, HOOK, IMPROVE, PAY, BIGDOCK, rng, dist, nearest, say, go, drive, createWorld, capOf, mineOf, speedOf} from './game.js';

export const KINDS = ['copper', 'silver', 'ruby', 'core'];
export const SIDES = ['EAST', 'SOUTH', 'WEST', 'NORTH'];
const TAU = Math.PI * 2, deg = Math.PI / 180;
const angOf = (p) => Math.atan2(p.y - BASE.y, p.x - BASE.x);
export const sideAt = (p) => ((Math.round(angOf(p) / (TAU / 4)) % 4) + 4) % 4;
const at = (a, r) => ({x: BASE.x + Math.cos(a) * r, y: BASE.y + Math.sin(a) * r});
const off = (dx, dy) => ({x: BASE.x + dx, y: BASE.y + dy});

/* ---------- the places ---------- */
// rail = what the track there costs; hard = without the bigger drill it digs at this share of the speed
export const LEVELS = [
  {id: 'rust', name: 'RUST ROCK', goal: 'Beat the Captain in wave 6', win: 6, waves: 12, hp: 1, gap: 46, first: 36, sky: 0, fronts: [0, 1, 3, 2], start: {copper: 50, silver: 0, ruby: 0, core: 0},
    zones: {
      home: {name: 'Home field', line: 'Copper, close by', ...off(0, 0), r: 330, mix: [['copper', 1]], stock: 11, amt: [22, 24]},
      silver: {name: 'Silver Ridge', line: 'For traps, lamps, step 2', ...off(620, -300), r: 165, mix: [['silver', 0.85], ['copper', 0.15]], stock: 9, amt: [26, 26], rail: {copper: 22}},
      geode: {name: 'Geode Hollow', line: 'Copper, some silver', ...off(-520, -290), r: 135, mix: [['copper', 0.7], ['silver', 0.3]], stock: 6, amt: [60, 60], rail: {copper: 18}},
      wreck: {name: 'The Old Freighter', line: 'Star cores for the dome', ...off(-560, 380), r: 120, mix: [['core', 1]], stock: 5, amt: [3, 1], once: true, hard: 0.35, rail: {copper: 20}},
      ruby: {name: 'Ruby Rift', line: 'Needs big drill', ...off(1130, 330), r: 185, mix: [['ruby', 0.9], ['silver', 0.1]], stock: 10, amt: [34, 26], hard: 0.4, rail: {copper: 30, silver: 14}},
    }},
  {id: 'ice', name: 'NIGHT SIDE', goal: 'Lamps first: half of them are cloaked', win: 6, waves: 12, hp: 0.94, far: 1.03, gap: 48, first: 40, sky: 1, dark: true, sneak: 1, ease: [null, {hp: 0.37, dps: 0.6, unready: 1.1, glow: 260}, {hp: 0.3, dps: 0.55, unready: 1.3, glow: 260}], fronts: [2, 3, 1, 0], start: {copper: 54, silver: 10, ruby: 0, core: 0},
    zones: {
      home: {name: 'Home field', line: 'Copper, close by', ...off(0, 0), r: 330, mix: [['copper', 1]], stock: 11, amt: [22, 24]},
      silver: {name: 'Silver Ridge', line: 'For traps, lamps, step 2', ...off(-560, -250), r: 160, mix: [['silver', 0.85], ['copper', 0.15]], stock: 9, amt: [26, 26], rail: {copper: 22}},
      geode: {name: 'Geode Hollow', line: 'Copper, some silver', ...off(560, 330), r: 135, mix: [['copper', 0.7], ['silver', 0.3]], stock: 6, amt: [60, 60], rail: {copper: 18}},
      wreck: {name: 'The Old Freighter', line: 'Star cores for the dome', ...off(1120, -260), r: 120, mix: [['core', 1]], stock: 6, amt: [3, 1], once: true, hard: 0.35, rail: {copper: 30}},
      ruby: {name: 'Ruby Rift', line: 'Needs big drill', ...off(-520, 400), r: 150, mix: [['ruby', 0.9], ['silver', 0.1]], stock: 9, amt: [28, 26], hard: 0.4, rail: {copper: 26, silver: 14}},
    }},
];
export const BOUNDS = {x0: -780, x1: 1440, y0: -560, y1: 780};

/* ---------- what stands on a side ---------- */
// one button each. A tap builds the next free place on the chosen side; when all its places are full the same button upgrades (step 2 silver, step 3 ruby).
export const BUILD = {
  wall: {name: 'Wall', line: 'Holds them in the crossfire: guns hit harder there', slots: 1, r: 132, cost: [{copper: 14}, {copper: 26}, {copper: 34, silver: 14}], hp: [280, 620, 1700]},
  gun: {name: 'Gun', line: 'Fast, one at a time. Armour shrugs it off', slots: 2, r: 104, cost: [{copper: 24}, {copper: 26, silver: 14}, {silver: 16, ruby: 18}], hp: [80, 130, 280], range: 190, dps: [21, 38, 82]},
  mortar: {name: 'Mortar', line: 'Slow blast. Best on swarms and armour', slots: 1, r: 74, cost: [{copper: 22, silver: 16}, {copper: 22, silver: 26}, {silver: 22, ruby: 24}], hp: [90, 140, 210], range: 300, min: 45, dmg: [36, 60, 160], blast: 46, every: 2.5},
  trap: {name: 'Coil trap', line: 'Slows and burns everything that crosses it', slots: 1, r: 160, cost: [{copper: 12, silver: 12}, {copper: 14, silver: 20}, {silver: 18, ruby: 16}], hp: [1, 1, 1], slow: [0.5, 0.42, 0.34], dps: [7, 12, 28], band: 28},
  lamp: {name: 'Lamp', line: 'Shows cloaked ones. Guns here hit harder', slots: 1, r: 126, cost: [{copper: 10, silver: 6}, {silver: 16, ruby: 6}], hp: [50, 110], boost: [1.15, 1.4], reach: 330},
};
export const DOME = {name: 'Dome', cost: [{silver: 24, copper: 24}, {ruby: 20, core: 3}, {ruby: 30, core: 6}], hp: [220, 360, 540, 780]};
export const PULSE = {every: 36, r: 265, dmg: 14, stun: 2.3};
export const FIX = 7;   // hull mended for one copper
export const BIGPRICE = {drill: {copper: 20}, cargo: {copper: 20, silver: 8}, tracks: {silver: 28}, scan: {copper: 20, silver: 10}, second: {silver: 40, ruby: 14}};
export const BIGFROM = {drill: 1, scan: 2, cargo: 3, tracks: 4, second: 5};
/* ---------- who comes ---------- */
export const FOES = {
  raider: {name: 'Raider', hp: 44, sp: 42, dps: 6.5, scrap: 2, blast: 0.5},
  runner: {name: 'Runner', hp: 20, sp: 84, dps: 4.5, scrap: 1, gun: [0.15, 0.25, 0.5]},
  armour: {name: 'Armoured', hp: 105, sp: 30, dps: 10, scrap: 4, gun: [0.1, 0.25, 0.7]},
  sneak: {name: 'Cloaked', hp: 48, sp: 47, dps: 10, scrap: 3, cloak: true, climbs: true},
  ram: {name: 'Ram', hp: 150, sp: 34, dps: 8, wall: 34, scrap: 4, gun: [0.6, 0.75, 0.9]},
  boss: {name: 'The Captain', hp: 900, sp: 22, dps: 26, scrap: 30, gun: [0.5, 0.65, 0.85], blast: 0.55, boss: true, shell: 5.5, blow: 62},
};
// fronts open one at a time: f counts into the level's own order of sides
// the first six are one run: every kind but the cloaked and the rams is met, and the Captain ends it. Seven to twelve are for those who go on
export const PLAN = [
  [[0, {raider: 3}]], [[0, {raider: 7}]], [[0, {raider: 6, runner: 9}]], [[1, {raider: 7, armour: 3}], [0, {runner: 7}]], [[0, {raider: 7, armour: 4}], [1, {runner: 10, raider: 3}]], [[0, {boss: 1, raider: 7, armour: 4}], [1, {runner: 10, armour: 2}]],
  [[1, {sneak: 4, raider: 4}], [2, {runner: 5}]], [[0, {ram: 2, armour: 3, raider: 4}], [2, {armour: 2, raider: 3}]],
  [[1, {runner: 14, sneak: 5}], [2, {ram: 2, sneak: 4}]], [[0, {armour: 6, raider: 5}], [1, {ram: 3, runner: 10}], [2, {sneak: 6}]], [[0, {armour: 6, ram: 3}], [1, {raider: 9}], [2, {runner: 14}], [3, {sneak: 6}]], [[1, {boss: 1, armour: 6, ram: 2}], [0, {boss: 1, runner: 12}], [3, {raider: 8, sneak: 5}]],
];
export const planOf = (w, n) => (PLAN[n - 1] || PLAN[PLAN.length - 1]).map(([f, who]) => { const m = {...who}; if (LV(w).sneak && n > 2 && m.raider > 2) { const k = Math.floor(m.raider / 2); m.raider -= k; m.sneak = (m.sneak || 0) + k; } return {side: LV(w).fronts[f], who: m}; });
// they come over the plain at a run and slow down where the fight is
export const RUSH = {r: 330, x: 1.6};
export const TUNE = {boss: 1.6, boss2: 2.7, hpUp: 2, far: 6.1, late: 0.5, dpsUp: 0.38, gunBite: 8, held: 4.2, domeFix: 1.5, trapRun: 4, crack: 1.8, led: 1.5, guard: 2.6, home: 5, unready: 0.4, ready: 1.4};
export const LV = (w) => LEVELS[w.big.level];
// the last wave of this run: the Captain in wave 6 wins it; who goes on after that (goOn) plays to wave 12
export const lastOf = (w) => (w.big.on ? LV(w).waves : LV(w).win);

/* ---------- prices ---------- */
export const afford = (w, c) => !!c && KINDS.every((k) => (w.big.stock[k] || 0) + 1e-6 >= (c[k] || 0));
export const pay = (w, c) => { for (const k in c) w.big.stock[k] -= c[k]; };
export const missing = (w, c) => { const o = {}; for (const k in c || {}) { const d = c[k] - (w.big.stock[k] || 0); if (d > 1e-6) o[k] = Math.ceil(d); } return o; };

/* ---------- the shop on the ground: company perks bought with credit between runs ---------- */
// what one step of each is worth (checks/base-campaign.mjs)
export const KIT = {copper: 30, silver: 14, hull: 60, plate: 0.2, dig: 0.15, ammo: 0.2, price: 0.1};
export const PERKS = {
  crate: {name: 'Supply crate', line: '+30 copper and +14 silver at the start', price: [40, 90, 160]},
  hull: {name: 'Thicker plates', line: '+60 dome hull, all you build is 20% tougher', price: [50, 100, 170]},
  crew: {name: 'Better drill bits', line: 'Digs 15% faster', price: [50, 100, 170]},
  ammo: {name: 'Hot ammo', line: 'Everything you build hits 20% harder', price: [60, 110, 180]},
  plan: {name: 'Good plans', line: 'Everything you build costs 10% less', price: [70, 120, 190]},
};

/* ---------- making the world ---------- */
// offered after two lost runs on a rock that was never held: the pirates come with weaker plates and bite less. The pay stays the same; one tap turns it off again
export const EASE = [{hp: 1, dps: 1}, {hp: 0.42, dps: 0.7, unready: 1.1}, {hp: 0.3, dps: 0.55, unready: 1.3}];   // unready: how hard a side still hits that is not ready
// a rock may have its own weaker pirates (LEVELS[n].ease). glow: how far from its middle the dome's own lights find the cloaked ones (62 without)
const easeOf = (g) => LEVELS[g.level].ease?.[g.ease || 0] || EASE[g.ease || 0];
export const easeOffer = (losses, wins, now = 0) => (!wins && now < EASE.length - 1 && losses >= 2 * (now + 1) ? now + 1 : 0);
export function createBig(seed = 1, level = 0, perks = {}, ease = 0) {
  const w = createWorld(seed), L = LEVELS[level];
  w.ore = []; w.hidden = []; w.money = 0; w.nextWave = L.first;
  const start = {...L.start}; start.copper += KIT.copper * (perks.crate || 0); start.silver += KIT.silver * (perks.crate || 0);
  w.big = {level, ease: EASE[ease] ? ease : 0, stock: start, dug: {copper: 0, silver: 0, ruby: 0, core: 0}, site: 'home', rails: {}, side: L.fronts[PLAN[0][0][0]], dome: 0, max: DOME.hp[0] + KIT.hull * (perks.hull || 0), extra: KIT.hull * (perks.hull || 0), pulse: 0.5, perks: {...perks}, kills: {}, built: 0, shells: [], sparks: [], bossN: 0,
    sides: [0, 1, 2, 3].map(() => ({wall: [null], gun: [null, null], mortar: [null], trap: [null], lamp: [null]}))};
  w.base.hull = w.big.max; Object.assign(w.drone, off(BIGDOCK, 0));
  for (const z in L.zones) for (let i = 0; i < L.zones[z].stock; i++) spawnIn(w, z);
  return w;
}
function spawnIn(w, z) {
  const Z = LV(w).zones[z], r = w.rand; let q = null;
  for (let tries = 0; tries < 14; tries++) {
    if (z === 'home') { const a = r() * TAU, d = 232 + r() * 95; q = {x: BASE.x + Math.cos(a) * d, y: BASE.y + Math.sin(a) * d}; } else { const a = r() * TAU, d = Math.sqrt(r()) * Z.r; q = {x: Z.x + Math.cos(a) * d, y: Z.y + Math.sin(a) * d * 0.8}; }
    if (!w.ore.some((o) => dist(o, q) < 46)) break;
  }
  let u = r(), kind = Z.mix[0][0]; for (const [k, share] of Z.mix) { if (u < share) { kind = k; break; } u -= share; }
  w.ore.push({...q, amt: Z.amt[0] + Math.floor(r() * Z.amt[1]), kind, zone: z, born: w.t, seen: true});
}
export const zoneOf = (w, p, pad = 40) => { const Z = LV(w).zones; for (const z in Z) if (z !== 'home' && dist(p, Z[z]) < Z[z].r + pad) return z; return dist(p, BASE) < Z.home.r + pad ? 'home' : null; };

/* ---------- places on the ground ---------- */
export function spot(kind, side, i = 0) {
  const a = side * 90 * deg, B = BUILD[kind];
  return at(a + (kind === 'gun' ? (i ? 27 : -27) * deg : kind === 'lamp' ? 0 : 0), B.r);
}
const all = (w, f) => { for (let s = 0; s < 4; s++) for (const k in BUILD) w.big.sides[s][k].forEach((b, i) => { if (b) f(b, k, s, i); }); };
// the next thing this button does on this side: {slot, lvl, cost} or null when it is all done
const cut = (w, c) => { const k = 1 - KIT.price * (w.big.perks.plan || 0); if (k === 1) return c; const o = {}; for (const q in c) o[q] = q === 'core' ? c[q] : Math.max(1, Math.round(c[q] * k)); return o; };
export function nextOf(w, kind, side) {
  if (kind === 'dome') { const n = w.big.dome; return DOME.cost[n] ? {lvl: n + 1, cost: cut(w, DOME.cost[n])} : null; }
  const list = w.big.sides[side][kind], B = BUILD[kind], free = list.findIndex((b) => !b);
  if (free >= 0) return {slot: free, lvl: 0, cost: cut(w, B.cost[0])};
  let best = -1; list.forEach((b, i) => { if (b.lvl < B.cost.length - 1 && (best < 0 || b.lvl < list[best].lvl)) best = i; });
  return best < 0 ? null : {slot: best, lvl: list[best].lvl + 1, cost: cut(w, B.cost[list[best].lvl + 1])};
}
// the side a tap builds on: the one the player picked. It starts where the first wave lands and never moves by itself: where they come from is announced, and answering it is the player's move (L110)
export const frontOf = (w) => w.big.side ?? threat(w);   // a run kept from before this rule has no side yet
export const faceTo = (w, side) => { w.big.side = side & 3; };
// the sides of the wave that is here or comes next
export const comingTo = (w) => { const n = w.pirates.length ? w.wave : w.wave + 1; return n > lastOf(w) ? [] : planOf(w, n).map((f) => f.side); };
// what the next wave asks for and is not there yet, the most pressing first: {kind, side, lvl, foe, n}. The advice line, the yellow button and the simulated players all read this
export function needs(w, n = w.wave + 1) {
  if (n > lastOf(w)) return []; const out = [], ps = planOf(w, n), open = w.big.open, late = n > 7 ? 1 : 0;
  const add = (q, kind, lvl, foe, num) => { if (open && !open.includes(kind)) return; const x = nextOf(w, kind, q.side); if (x && x.lvl <= lvl && !out.some((o) => o.kind === kind && o.side === q.side)) out.push({kind, side: q.side, lvl: x.lvl, foe, n: num}); };
  for (const q of ps) { const s = q.who; if (!w.big.sides[q.side].gun.some(Boolean)) add(q, 'gun', 0, '', 0); add(q, 'wall', 0, '', 0); if (s.sneak) add(q, 'lamp', 0, 'sneak', s.sneak); if (s.runner >= 5) add(q, 'trap', 0, 'runner', s.runner); if (s.boss) add(q, 'mortar', 0, 'boss', s.boss); if (s.armour >= 2) add(q, 'mortar', 0, 'armour', s.armour); if (s.ram) add(q, 'mortar', 1, 'ram', s.ram); }
  for (const q of ps) { const s = q.who; add(q, 'gun', 0, '', 0); if (s.boss) { add(q, 'wall', 1, 'boss', s.boss); add(q, 'mortar', 1, 'boss', s.boss); } if (late) { if (s.runner >= 10) add(q, 'trap', 1, 'runner', s.runner); if (s.armour) add(q, 'mortar', 2, 'armour', s.armour); add(q, 'gun', n > 9 ? 2 : 1, '', 0); add(q, 'wall', n > 9 ? 2 : 1, '', 0); } }
  return out;
}
export function threat(w) {
  const n = [0, 0, 0, 0]; for (const p of w.pirates) n[p.side] += p.max;
  const m = Math.max(...n); if (m > 0) return n.indexOf(m);
  return w.wave < lastOf(w) ? planOf(w, w.wave + 1)[0].side : 0;
}
export function build(w, kind, side = frontOf(w)) {
  const n = nextOf(w, kind, side); if (!n || !afford(w, n.cost) || w.over) return null;
  pay(w, n.cost); w.big.built++; paidFor(w, n.cost);
  if (kind === 'dome') { const was = w.big.max; w.big.dome = n.lvl; w.big.max = DOME.hp[n.lvl] + w.big.extra; w.base.hull += w.big.max - was; w.events.push({t: w.t, msg: 'The dome grows a layer.', built: {kind, side, lvl: n.lvl, x: BASE.x, y: BASE.y}}); return {kind, lvl: n.lvl}; }
  const p = spot(kind, side, n.slot), hp = Math.round(BUILD[kind].hp[n.lvl] * (1 + KIT.plate * (w.big.perks.hull || 0))), b = w.big.sides[side][kind][n.slot] || (w.big.sides[side][kind][n.slot] = {...p, kind, side, i: n.slot, born: w.t, cool: 0});
  b.lvl = n.lvl; b.max = hp; b.hp = hp; b.at = w.t;
  w.events.push({t: w.t, msg: BUILD[kind].name + (n.lvl ? ' raised to step ' + (n.lvl + 1) : ' built') + ' on the ' + SIDES[side].toLowerCase() + ' side.', built: {kind, side, lvl: n.lvl, x: p.x, y: p.y}});
  return b;
}
export function damage(w) { let n = Math.max(0, w.big.max - w.base.hull); all(w, (b) => { n += b.max - b.hp; }); return n; }
// what the mending costs: a wall is only plates, so its hull is far cheaper than a machine's
const price = (b) => (b.kind === 'wall' ? FIX * 3 : FIX);
// one tap: copper becomes hull, the dome first, then what is most broken. It spends what there is, never more than is needed.
export function repair(w) {
  const S = w.big.stock; if (damage(w) < 1 || S.copper < 1 || w.over) return 0; let used = 0;
  const put = (o, key, max, per) => { const m = Math.min(S.copper * per, max - o[key]); if (m <= 0) return; o[key] += m; used += m; S.copper = Math.max(0, S.copper - m / per); };
  const list = []; all(w, (b) => { if (b.hp < b.max) list.push(b); });
  if (w.base.hull < w.big.max * 0.5) put(w.base, 'hull', w.big.max, TUNE.domeFix);
  list.sort((a, b) => a.hp / a.max - b.hp / b.max).forEach((b) => put(b, 'hp', b.max, price(b))); put(w.base, 'hull', w.big.max, TUNE.domeFix);
  w.events.push({t: w.t, msg: 'Repaired.', fixed: Math.round(used)}); return used;
}
export const repairCost = (w) => { let n = Math.max(0, w.big.max - w.base.hull) / TUNE.domeFix; all(w, (b) => { n += (b.max - b.hp) / price(b); }); return Math.ceil(n); };
export function pulse(w) {
  if (w.big.pulse < 1 || w.over) return false; w.big.pulse = 0; let n = 0;
  for (const p of w.pirates) { const d = dist(p, BASE); if (d > PULSE.r) continue; n++; p.hp -= PULSE.dmg * (1 + w.big.dome * 0.5); p.stun = p.kind === 'boss' ? 1.2 : PULSE.stun; p.shown = 3; if (p.kind !== 'boss') { const a = angOf(p), k = Math.min(PULSE.r + 20, d + 55); Object.assign(p, at(a, k)); } if (p.aim) p.aim = null; }
  w.big.shells.length = 0; w.events.push({t: w.t, msg: 'Pulse!', pulse: n}); return true;
}
// the dome is going: what one tap can still do, and about how many seconds each buys (checks/base-rescue.mjs plays every answer out and compares). Best first; what buys less than LEAST is not worth the tap and is left out
export const LEAST = 1.5;
export function rescue(w) {
  const g = w.big, S = g.stock, f = threat(w), hull = w.base.hull, out = []; let near = 0, all1 = 0, hp = 0, n = 0, back = 0;
  for (const p of w.pirates) { const r = dist(p, BASE); if (r > PULSE.r) { all1 += r < 420 ? p.dps * 0.3 : 0; continue; } near += p.dps; all1 += p.dps; hp += p.hp; n++; back += p.dps * (p.kind === 'boss' ? 1.2 : p.hp <= PULSE.dmg * (1 + g.dome * 0.5) ? 9 : PULSE.stun + 55 / p.sp); }
  if (!n) return out; const rate = (max) => Math.max(1, Math.min(all1, max * HOLD.half)), R = rate(g.max), left = hull / R;
  const to = Math.min(S.copper * TUNE.domeFix, g.max - hull); if (to > 0) out.push({do: 'fix', secs: 0.85 * to / R, copper: Math.min(Math.floor(S.copper), repairCost(w))});
  if (g.pulse >= 1) out.push({do: 'pulse', secs: 0.85 * back / near * Math.min(1, near / R)});
  { const q = nextOf(w, 'dome', f); if (q && afford(w, q.cost)) { const max = DOME.hp[q.lvl] + g.extra; out.push({do: 'dome', secs: (hull + max - g.max) / rate(max) - left, cost: q.cost}); } }
  // a new gun or mortar thins them out: the share of the bite it takes away in the time that is left
  for (const k of ['gun', 'mortar']) { const q = nextOf(w, k, f); if (!q || !afford(w, q.cost)) continue; const d = k === 'gun' ? BUILD.gun.dps[q.lvl] - (q.lvl ? BUILD.gun.dps[q.lvl - 1] : 0) : (BUILD.mortar.dmg[q.lvl] - (q.lvl ? BUILD.mortar.dmg[q.lvl - 1] : 0)) / BUILD.mortar.every * Math.min(3, n * 0.4); out.push({do: k, secs: Math.min(left, d * mul(w) * left / Math.max(1, hp) * left * 0.5), cost: q.cost}); }
  // the robot on guard shoots harder and points the guns: worth much while they are few, nothing against a crowd (or when it stands guard already)
  if (w.drone.act !== 'GUARD') { const d = dist(w.drone, BASE), t = Math.max(0, d - 130) / speedOf(w); let guns = 0; for (const s of g.sides) for (const b of s.gun) if (b && b.hp > 0) guns++; const rem = left - t; if (rem > 0.8) out.push({do: 'home', secs: Math.min(9, (g.ready && !g.ready[f] ? 0 : 1) * TUNE.home * rem * (1 + guns) * Math.min(1, 4 / n) / Math.max(300, hp) * 100)}); }
  return out.filter((q) => q.secs >= LEAST).sort((a, b) => b.secs - a.secs);
}
export function layRail(w, z) { const R = LV(w).zones[z] && LV(w).zones[z].rail; if (!R || w.big.rails[z] || !afford(w, R)) return false; pay(w, R); w.big.rails[z] = {at: w.t}; w.events.push({t: w.t, msg: 'Rail laid to ' + LV(w).zones[z].name + '.', rail: z}); return true; }
export function setSite(w, z) { if (z !== 'auto' && !LV(w).zones[z]) return false; w.big.site = z; w.big.errand = null; w.big.stuckT = 0; for (const d of [w.drone, w.drone2]) if (d) d.rich = null; return true; }

/* ---------- copper lies idle and every step wants another ore ---------- */
// stuck: nothing on the side that comes next can be paid, and what is missing is not copper. One button then sends the robot for it, and it stays there until a step that needs that ore is paid
const FROM = {silver: 'silver', ruby: 'ruby', core: 'wreck'}, WANT = ['mortar', 'gun', 'wall', 'trap', 'lamp', 'dome'];
export const STUCK = {secs: 15, first: 4, ask: 1.5, copper: 40};
export function stuckOn(w) {
  const g = w.big, S = g.stock; if (w.over || w.wave < 1 || g.errand) return null;
  // turned to the side that is announced, and what stops them there waits for silver alone: the button comes at once, whatever else could be bought
  if (!w.pirates.length && g.site !== FROM.silver) { const q = missingFor(w).find((o) => o.foe && o.side === frontOf(w)), n = q && nextOf(w, q.kind, q.side), m = n && missing(w, n.cost); if (m && m.silver && !m.ruby && !m.core) { const R = LV(w).zones.silver.rail; return {ask: true, kind: q.kind, side: q.side, lvl: n.lvl, ore: 'silver', zone: 'silver', n: n.cost.silver, copper: n.cost.copper || 0, rail: !g.rails.silver && afford(w, R) && S.copper - R.copper >= (n.cost.copper || 0) ? R : null}; } }
  if (S.copper < STUCK.copper) return null;
  const f = frontOf(w), open = g.open || WANT, first = needs(w).filter((q) => q.side === f).map((q) => q.kind), next = [...new Set([...first, ...WANT])].filter((k) => open.includes(k)).map((k) => ({kind: k, n: nextOf(w, k, f)})).filter((q) => q.n); if (next.some((q) => afford(w, q.n.cost))) return null;
  for (const ore of w.wave < 4 ? ['silver'] : ['silver', 'ruby', 'core']) { const q = next.find((o) => { const m = missing(w, o.n.cost); return m[ore] && Object.keys(m).length === 1; }); if (!q || g.site === FROM[ore]) continue; const R = LV(w).zones[FROM[ore]].rail; return {kind: q.kind, side: f, lvl: q.n.lvl, ore, zone: FROM[ore], n: q.n.cost[ore], copper: q.n.cost.copper || 0, rail: !g.rails[FROM[ore]] && afford(w, R) && S.copper - R.copper >= (q.n.cost.copper || 0) ? R : null}; }
  return null;
}
export function sendFor(w, q = stuckOn(w)) { if (!q) return false; if (q.rail && afford(w, q.rail)) layRail(w, q.zone); setSite(w, q.zone); w.big.errand = q; w.big.sent = (w.big.sent || 0) + 1; return true; }
function paidFor(w, cost) { const e = w.big.errand; if (e && cost[e.ore]) { w.big.steps = (w.big.steps || 0) + 1; setSite(w, 'home'); w.events.push({t: w.t, msg: 'Paid. The robot digs at home again.', errandDone: e}); } }
function errandStep(w, dt) {
  const g = w.big; if ((g.lookT = (g.lookT || 0) - dt) > 0) return; g.lookT = 0.5; const e = g.errand;
  // home again when the ore is there and copper is short, or (ruby, star cores) nobody pays the step with it for 12 s, or when the next wave asks for silver while it digs something rarer
  if (e) { const have = g.stock[e.ore] >= e.n; if (have) e.t = (e.t || 0) + 0.5; if (have && (g.stock.copper + 1 < e.copper || e.t > 12 && e.ore !== 'silver') || e.ore !== 'silver' && needs(w).some((q) => q.foe && missing(w, nextOf(w, q.kind, q.side).cost).silver)) setSite(w, 'home'); return; }
  g.stuckT = stuckOn(w) ? (g.stuckT || 0) + 0.5 : 0;
}
// while another side is announced and not ready, no button for the side that is ready stands in front of the line that says where to turn
export const elsewhere = (w) => { if (w.pirates.length) return false; const m = missingFor(w); return m.length > 0 && !m.some((o) => o.side === frontOf(w)); };
export const canSend = (w) => { const t = w.big.stuckT || 0, q = t >= STUCK.ask ? stuckOn(w) : null; return q && !elsewhere(w) && (q.ask || t >= (w.big.sent ? STUCK.secs : STUCK.first)) ? q : null; };

/* ---------- riding ---------- */
export const RAILX = 3.2;
// on a finished track the robot rides: it walks to the line, rides to its end and walks the last bit
function travel(w, d, to, dt, speed) {
  const zs = LV(w).zones; let z = null; d.ride = false;
  for (const k in w.big.rails) { const Z = zs[k]; if (to === BASE || to.guard ? onLine(d, Z) || dist(d, Z) < Z.r + 60 : dist(to, Z) < Z.r + 30) { z = Z; break; } }
  if (!z) return go(d, to, dt, speed);
  const L = dist(BASE, z), ux = (z.x - BASE.x) / L, uy = (z.y - BASE.y) / L, s = (d.x - BASE.x) * ux + (d.y - BASE.y) * uy, l = -(d.x - BASE.x) * uy + (d.y - BASE.y) * ux;
  const home = to === BASE || to.guard, S0 = 118, S1 = L - 20, end = home ? S0 : S1;
  if (home ? s <= S0 + 8 : s >= S1 - 8 || dist(d, to) < 90) return go(d, to, dt, speed);
  if (Math.abs(l) > 7) { const q = Math.max(S0, Math.min(S1, s + (home ? -1 : 1) * Math.abs(l) * 0.8)); go(d, {x: BASE.x + ux * q, y: BASE.y + uy * q}, dt, speed); return false; }
  if (s < S0 - 10) { go(d, {x: BASE.x + ux * S0, y: BASE.y + uy * S0}, dt, speed); return false; }
  d.ride = true; go(d, {x: BASE.x + ux * end, y: BASE.y + uy * end}, dt, speed * RAILX); return false;
}
function onLine(d, Z) { const L = dist(BASE, Z), ux = (Z.x - BASE.x) / L, uy = (Z.y - BASE.y) / L, s = (d.x - BASE.x) * ux + (d.y - BASE.y) * uy, l = Math.abs(-(d.x - BASE.x) * uy + (d.y - BASE.y) * ux); return s > 110 && s < L && l < 70; }

/* ---------- what the rule list asks (game.js calls these) ---------- */
const mul = (w) => 1 + KIT.ammo * (w.big.perks.ammo || 0);
const cheapUp = (w) => { const s = threat(w); let b = null, bc = 1e9; for (const k of ['gun', 'mortar', 'wall', 'trap']) { const n = nextOf(w, k, s); if (n && n.lvl > 0 && afford(w, n.cost)) { const c = KINDS.reduce((a, q) => a + (n.cost[q] || 0) * PAY[q], 0); if (c < bc) { bc = c; b = k; } } } return b && {k: b, s}; };
const gunFree = (w) => { const s = threat(w), n = nextOf(w, 'gun', s); return n && n.lvl === 0 && afford(w, n.cost) ? s : -1; };
Object.assign(HOOK, {
  guard: () => TUNE.guard,
  travel, step: stepBig,
  canBuild: (w) => gunFree(w) >= 0, canUpgrade: (w) => !!cheapUp(w),
  ruleBuild: (w) => { const s = gunFree(w); if (s >= 0) build(w, 'gun', s); }, ruleUpgrade: (w) => { const u = cheapUp(w); if (u) build(w, u.k, u.s); },
  openImprovements: (w) => Object.keys(BIGPRICE).filter((k) => !w.bot[k] && w.wave >= BIGFROM[k]),
  canImprove: (w) => !!w.saving && !w.bot[w.saving] && !!BIGPRICE[w.saving] && !(w.big.errand && BIGPRICE[w.saving][w.big.errand.ore]) && afford(w, BIGPRICE[w.saving]), payImprove: (w, k) => pay(w, BIGPRICE[k]),
  waveSoon: (w) => { const n = warnIn(w); return (n !== null && n < 3 && !w.pirates.length) || w.pirates.some((p) => dist(p, BASE) < 340); },
  hurt: (w) => damage(w) > 1,
  field: (w, d) => { const z = w.big.site; if (z === 'auto') return w.ore; const l = w.ore.filter((o) => o.zone === z); return l.length ? l : w.ore.filter((o) => o.zone === 'home'); },
  digRate: (w, o) => ((LV(w).zones[o.zone] || {}).hard && !w.bot.drill ? LV(w).zones[o.zone].hard : 1) * (o.kind === 'core' ? 0.22 : 1) * (1 + KIT.dig * (w.big.perks.crew || 0)),
  store: (w, d, m) => { const h = d.hold || {}, tot = KINDS.reduce((a, k) => a + (h[k] || 0), 0); if (tot <= 1e-9) return; for (const k of KINDS) if (h[k]) { const q = Math.min(h[k], m * h[k] / tot); h[k] -= q; w.big.stock[k] += q; w.big.dug[k] += q; w.earned += q * PAY[k]; } },
  mend: (w, d, dt) => { if (d.hull < 100) { d.hull = Math.min(100, d.hull + 18 * dt); return; } let b = null; all(w, (o) => { if (o.hp < o.max && (!b || o.hp / o.max < b.hp / b.max)) b = o; }); if (w.base.hull < w.big.max && (!b || w.base.hull / w.big.max < b.hp / b.max)) w.base.hull = Math.min(w.big.max, w.base.hull + 9 * dt); else if (b) b.hp = Math.min(b.max, b.hp + 12 * dt); },
  guardSpot: (w, d) => ({...at(threat(w) * 90 * deg + (d.second ? 0.5 : -0.12), 112), guard: true}),
  shot: (w, p) => (p.kind === 'armour' ? 0.6 : 1),
});

/* ---------- waves ---------- */
// seconds until the next wave lands (null when none is coming): it starts counting once the last one is beaten or its time is up
export const warnIn = (w) => (w.wave < lastOf(w) ? Math.max(0, w.nextWave - w.t) : null);
// a side is ready when a wall, two guns and what stops this wave's kinds stand there at the moment they land: then everything on it hits much harder. What was missing is kept for the banner and the end card
export const missingFor = (w, n) => needs(w, n).filter((o) => o.foe || !o.lvl);
function land(w) {
  { const miss = missingFor(w); w.big.ready = [0, 1, 2, 3].map((s) => !miss.some((o) => o.side === s)); w.big.unmet = miss[0] ? {...miss[0], wave: w.wave + 1} : null; }
  w.wave++; w.nextWave = w.t + LV(w).gap + Math.min(14, w.wave * 1.2); const n = w.wave, up = n < 7 ? 1 + TUNE.hpUp * (n - 1) : (TUNE.far + TUNE.late * (n - 7)) * (LV(w).far || 1);
  let count = 0; for (const {side, who} of planOf(w, n)) {
    const list = []; for (const k in who) for (let i = 0; i < who[k]; i++) list.push(k);
    list.forEach((k, i) => { const F = FOES[k], a = side * 90 * deg + (w.rand() - 0.5) * 56 * deg, r = (k === 'boss' ? 560 : 540) + i * 13 + w.rand() * 40, hp = Math.round(F.hp * (k === 'boss' ? (n > 6 ? TUNE.boss2 : TUNE.boss) : up) * LV(w).hp * easeOf(w.big).hp);
      w.pirates.push({...at(a, r), kind: k, side, hp, max: hp, sp: F.sp * (0.93 + w.rand() * 0.14), dps: F.dps * (1 + TUNE.dpsUp * (Math.min(n, 6) - 1)) * easeOf(w.big).dps, armour: k === 'armour', cloak: !!F.cloak, stun: 0, shell: k === 'boss' ? 4 : 0, lane: a, id: ++w.big.bossN}); count++; });
  }
  w.events.push({t: w.t, msg: 'Wave ' + n + ': ' + count + ' pirates from the ' + planOf(w, n).map((x) => SIDES[x.side].toLowerCase()).join(' and ') + '.', wave: n});
}
// the dome gives way slowly, however many bite at it: at least 2.5 s from whole to half and about 5 s from half to nothing, and copper put into it buys more. Time to read the warning and to do something
export const HOLD = {whole: 1 / 5, half: 1 / 12};
const hitB = (w, b, n) => { if (b === w.base || b === BASE) { n = Math.min(n, w.big.room ?? 0); w.big.room -= n; w.base.hull -= n; } else { const was = b.hp; b.hp = Math.max(0, b.hp - n); if (was > 0 && b.hp <= 0) w.events.push({t: w.t, msg: BUILD[b.kind].name + ' down on the ' + SIDES[b.side].toLowerCase() + ' side. Repair brings it back.', down: b}); } };

function stepBig(w, rules, dt) {
  w.t += dt; w.events.length = 0; const g = w.big, L = LV(w);
  const was = g.warned, LAST = lastOf(w); if (w.wave < LAST) {
    // a beaten wave brings the next one no sooner: the quiet time is the player's. A wave that is still fighting when the next is due holds it back for up to 16 s.
    if (w.pirates.length > 2 && w.nextWave - w.t < 12 && (g.held || 0) < 16) { w.nextWave += dt; g.held = (g.held || 0) + dt; }
    if (w.nextWave - w.t <= 12 && was !== w.wave + 1) { g.warned = w.wave + 1; w.events.push({t: w.t, msg: 'Pirates on the way.', warn: planOf(w, w.wave + 1)}); }
    if (w.t >= w.nextWave) { g.held = 0; land(w); }
  }
  { const v = w.big.max * (w.base.hull > w.big.max / 2 ? HOLD.whole : HOLD.half); g.room = Math.min(v, (g.room ?? v) + v * dt); }
  g.pulse = Math.min(1, g.pulse + dt / PULSE.every); errandStep(w, dt);
  const drones = w.drone2 ? [w.drone, w.drone2] : [w.drone], main = w.drone, SPD = speedOf(w), MINE = mineOf(w), CAPW = capOf(w);
  for (const d of drones) { w.drone = d; drive(w, d, rules, dt, SPD, MINE, CAPW); } w.drone = main;
  const M0 = mul(w), led = [1, 1, 1, 1]; for (const d of drones) if (d.act === 'GUARD' && dist(d, BASE) < 175) led[sideAt(d)] = TUNE.led; g.led = led;   // a robot that stands guard points out the targets: everything on its side hits harder
  /* what is lit, and what is slowed */
  for (const p of w.pirates) {
    p.slow = 1; p.shown = Math.max(0, (p.shown || 0) - dt); const S = g.sides[sideAt(p)], r = dist(p, BASE), lamp = S.lamp[0], trap = S.trap[0];
    p.lit = !!(lamp && lamp.hp > 0 && r < BUILD.lamp.reach); p.lampk = p.lit ? BUILD.lamp.boost[lamp.lvl] : 1;
    if (FOES[p.kind].cloak) p.cloak = !(p.lit || p.shown > 0 || r < (easeOf(g).glow || 62));
    if (trap && Math.abs(r - BUILD.trap.r) < BUILD.trap.band) { p.slow = BUILD.trap.slow[trap.lvl]; if (p.kind === 'boss') p.slow = 0.7; p.hp -= BUILD.trap.dps[trap.lvl] * M0 * (p.kind === 'runner' ? TUNE.trapRun : 1) * dt; p.zap = w.t; if (p.kind === 'sneak') p.shown = Math.max(p.shown, 0.6); }
  }
  /* guns and mortars */
  for (let s = 0; s < 4; s++) {
    const M = M0 * led[s] * (g.ready ? (g.ready[s] ? easeOf(g).ready || TUNE.ready : easeOf(g).unready || TUNE.unready) : 1); for (const b of g.sides[s].gun) { if (!b) continue; b.fire = null; if (b.hp <= 0) continue; let t = null, td = BUILD.gun.range; for (const p of w.pirates) { if (p.cloak) continue; const d = dist(p, b) + (FOES[p.kind].gun && b.lvl < 1 ? 25 : 0); if (d < td) { td = d; t = p; } }
      if (t) { t.hp -= BUILD.gun.dps[b.lvl] * (FOES[t.kind].gun ? FOES[t.kind].gun[b.lvl] : 1) * t.lampk * (t.bite && t.bite.kind === 'wall' ? TUNE.held : 1) * M * dt; b.fire = {x: t.x, y: t.y}; } }
    for (const b of g.sides[s].mortar) { if (!b || b.hp <= 0) continue; b.cool -= dt; if (b.cool > 0) continue; let best = null, bn = 0; for (const p of w.pirates) { if (p.cloak) continue; const d = dist(p, b); if (d > BUILD.mortar.range || d < BUILD.mortar.min) continue; let n = 0; for (const q of w.pirates) if (dist(p, q) < BUILD.mortar.blast) n += Math.min(q.hp, BUILD.mortar.dmg[b.lvl]) ; if (n > bn) { bn = n; best = p; } }
      if (best) { b.cool = BUILD.mortar.every; const F = 0.7, to = best.stun > 0 ? BASE : BASE, a = Math.atan2(to.y - best.y, to.x - best.x), v = blocked(w, best) ? 0 : best.sp * best.slow * F * 0.8; g.sparks.push({x: best.x + Math.cos(a) * v, y: best.y + Math.sin(a) * v, fx: b.x, fy: b.y, t: F, len: F, dmg: BUILD.mortar.dmg[b.lvl] * M}); b.shot = w.t; } else b.cool = 0.2; }
  }
  for (let i = g.sparks.length - 1; i >= 0; i--) { const s = g.sparks[i]; s.t -= dt; if (s.t > 0) continue; g.sparks.splice(i, 1); for (const p of w.pirates) { const d = dist(p, s); if (d < BUILD.mortar.blast) p.hp -= s.dmg * (p.bite && p.bite.kind === 'wall' ? TUNE.held : 1) * (d < 18 ? 1 : 0.75) * (p.kind === 'armour' ? TUNE.crack : FOES[p.kind].blast || 1); } w.events.push({t: w.t, blast: s}); }
  /* the pirates */
  for (const p of w.pirates) {
    if (p.stun > 0) { p.stun -= dt; continue; }
    const F = FOES[p.kind], r = dist(p, BASE); p.bite = null;
    if (F.boss) { p.shell -= dt; if (p.aim) { p.aim.t -= dt; if (p.aim.t <= 0) { const q = p.aim; p.aim = null; all(w, (b) => { if (dist(b, q) < 40) hitB(w, b, F.blow * (w.wave > 6 ? 1.35 : 1)); }); if (dist(BASE, q) < 45) hitB(w, w.base, F.blow * 0.6); for (const d of drones) if (dist(d, q) < 40) d.hull -= 34; w.events.push({t: w.t, slam: q}); } }
      else if (p.shell <= 0 && r < 430) { p.shell = F.shell; let q = null, qd = 1e9; all(w, (b) => { if (b.hp > 0 && b.kind !== 'trap') { const d = dist(p, b) + w.rand() * 60; if (d < qd) { qd = d; q = b; } } }); q = q && qd < 330 ? q : BASE; p.aim = {x: q.x, y: q.y, t: 1.9}; w.events.push({t: w.t, aim: p.aim}); } }
    // a robot in the way is fought; otherwise straight for the ore in the dome, through whatever stands there
    const d = drones.reduce((a, b) => (dist(p, a) <= dist(p, b) ? a : b)), dd = dist(p, d); let to = null, reach = 0;
    const wall = blocked(w, p);
    if (dd < 62 && !F.boss && p.kind !== 'ram' && !(p.kind === 'runner' && r < 240) && !(wall && dist(d, BASE) < BUILD.wall.r)) { to = d; reach = 13; }   // nobody walks through a wall that stands, not even for a robot
    if (!to && wall) { if (r <= BUILD.wall.r + 16) { hitB(w, wall, (F.wall || p.dps) * dt); p.bite = wall; continue; } to = BASE; reach = BUILD.wall.r + 15; }
    if (!to) { let b = null, bd = p.kind === 'sneak' ? 130 : p.kind === 'runner' ? 60 : 105; if (r < 190) for (const k of ['gun', 'mortar', 'lamp']) for (const q of g.sides[sideAt(p)][k]) if (q && q.hp > 0 && dist(p, q) < bd) { bd = dist(p, q); b = q; } if (b) { to = b; reach = 17; } else { to = BASE; reach = 56; } }
    const k = dist(p, to); if (k > reach) { const s = Math.min(k - reach + 0.5, p.sp * p.slow * (r > RUSH.r ? RUSH.x : 1) * dt); p.x += (to.x - p.x) / k * s; p.y += (to.y - p.y) / k * s; } else { p.bite = to; if (to === d) d.hull -= p.dps * dt * (w.bot.cargo ? 0.7 : 1); else hitB(w, to, p.dps * (to === BASE ? 1 : TUNE.gunBite) * dt); }
  }
  // they keep off each other, so a crowd is a crowd and not one stack
  for (let i = 0; i < w.pirates.length; i++) for (let j = i + 1; j < w.pirates.length; j++) { const a = w.pirates[i], b = w.pirates[j], dx = b.x - a.x, dy = b.y - a.y, m = a.kind === 'boss' || b.kind === 'boss' ? 40 : 22, q = dx * dx + dy * dy; if (q < m * m && q > 0.01) { const k = Math.sqrt(q), s = Math.min(1, dt * 6) * (m - k) / k / 2, sa = a.kind === 'boss' ? 0 : 1, sb = b.kind === 'boss' ? 0 : 1; a.x -= dx * s * sa; a.y -= dy * s * sa; b.x += dx * s * sb; b.y += dy * s * sb; } }
  for (let k = w.pirates.length - 1; k >= 0; k--) { const p = w.pirates[k]; if (p.hp > 0) continue; w.pirates.splice(k, 1); w.kills++; g.kills[p.kind] = (g.kills[p.kind] || 0) + 1; const s = FOES[p.kind].scrap; g.stock.copper += s; g.scrap = (g.scrap || 0) + s; if (p.kind === 'boss') g.stock.core += 3; w.events.push({t: w.t, dead: p, scrap: s}); }
  for (const d of drones) if (d.hull <= 0) { w.deaths++; w.events.push({t: w.t, msg: 'Robot wrecked. Its load is lost, a new one rolls out.', wrecked: {x: d.x, y: d.y}}); d.hull = 100; d.cargo = 0; d.load = 0; d.hold = {}; d.rich = null; d.selling = false; Object.assign(d, off(BIGDOCK + 6, 0)); }
  if (!w.pirates.length && w.base.hull > 0 && w.base.hull < g.max) w.base.hull = Math.min(g.max, w.base.hull + 1.5 * dt);
  for (const z in L.zones) { const Z = L.zones[z]; if (Z.once) continue; let n = 0; for (const o of w.ore) if (o.zone === z) n++; if (n < Z.stock && w.rand() < dt * (z === 'home' ? 0.42 : 0.2)) spawnIn(w, z); }
  if (w.wave > 0 && !w.pirates.length && g.cleared !== w.wave) { g.cleared = w.wave; w.events.push({t: w.t, msg: 'Wave ' + w.wave + ' beaten.', cleared: w.wave}); }
  // said once each time it falls that far; mending it above the line arms the warning again
  { const f = w.base.hull / g.max, a = f <= 0.25 ? 2 : f <= 0.5 ? 1 : 0; if (a > (g.alarm || 0) && f > 0) w.events.push({t: w.t, msg: 'The dome is at ' + (a > 1 ? 'a quarter.' : 'half.'), alarm: a}); if (a > (g.alarm || 0) || f > (g.alarm > 1 ? 0.33 : 0.58)) g.alarm = a; }
  if (w.base.hull <= 0) { w.base.hull = 0; w.over = 'lost'; w.events.push({t: w.t, msg: 'The dome is gone.'}); }
  else if (w.wave >= LAST && !w.pirates.length) { w.over = 'won'; w.events.push({t: w.t, msg: 'Rock held.'}); }
  return w;
}
// the wall that stands in this pirate's way (cloaked ones climb over it)
function blocked(w, p) { if (FOES[p.kind].climbs) return null; const b = w.big.sides[sideAt(p)].wall[0]; return b && b.hp > 0 && dist(p, BASE) > BUILD.wall.r - 6 ? b : null; }

/* ---------- what a run is worth, and what is kept ---------- */
export const worth = (w) => Math.round(KINDS.reduce((a, k) => a + w.big.dug[k] * PAY[k], 0) * 0.12 + w.kills + (w.big.cleared || 0) * 20);
// a lost run still pays three quarters, a held rock half as much again. What comes after the first Captain is counted on its own and pays more; the win before it is safe
export const RATE = {lost: 0.75, won: 1.5, onLost: 1.2, onWon: 2.5};
// a pat for the robot: once a run it has kept a little back
export const pat = (w) => { if (w.big.patted) return 0; w.big.patted = true; w.big.stock.copper += 3; return 3; };
export const keeps = (w) => Math.round((worth(w) - (w.big.banked || 0)) * (w.big.on ? (w.over === 'won' ? RATE.onWon : RATE.onLost) : w.over === 'won' ? RATE.won : RATE.lost));
export function goOn(w) { if (w.over !== 'won' || w.big.on) return false; w.big.banked = worth(w); w.big.on = true; w.over = null; w.nextWave = Math.max(w.nextWave, w.t + 45); return true; }
// a run waits between two waves: plain data in, the same world out
export function pack(w) { const o = {}; for (const k in w) if (typeof w[k] !== 'function' && !['events', 'pirates', 'tgt', 'ore'].includes(k)) o[k] = w[k]; const c = JSON.parse(JSON.stringify(o, (k, v) => (k === 'rich' || k === 'fire' || k === 'bite' ? undefined : v))); c.ore = w.ore.map((q) => ({...q})); return c; }
export function unpack(c) { try { const w = createBig(c.seed, c.big.level, c.big.perks, c.big.ease || 0), keep = {rand: rng((c.seed * 31 + Math.floor(c.t * 20)) >>> 0), ro: w.ro}; Object.assign(w, JSON.parse(JSON.stringify(c)), keep, {pirates: [], events: [], over: null}); w.big.shells = []; w.big.sparks = []; w.nextWave = Math.max(w.nextWave, w.t + 15); w.drone.rule = -1; return w; } catch (e) { return null; } }
