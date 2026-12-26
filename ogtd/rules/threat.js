// The rising threat: what a wave is MADE of, and how hard it leans. Pure, like the rest of rules/: no clock, no renderer.
// The source's table (data.js WAVES, sim.waveInfo) still says which armour, ability, health and gold a wave stands for.
// This file turns that into a squad: several kinds of monster per wave, each with its own speed and its own counter,
// an elite pack every 5th wave, a boss every 10th, and a clock that keeps the next wave coming whether you are ready or not.
// Ours, not the source's. Every number a designer might tune is in TUNE.

export const TUNE = {
  // Wave strength over the source's table: hp x (1 + a * n^p). n=10 1.4x, n=30 4.2x, n=55 8.6x with these.
  seatEarly: 0.1, earlyA: 0.3, earlyN: 4, earlyEnd: 14, rampStart: 0.7, heatA: 0.0025, heatP: 1.75, heatFrom: 4, eliteFrom: 15,
  plateMul: 0.6, eliteHp: 5, bossPool: 0.35, pressFrom: 10,
  // Speed over the road: 1 + n * rate, never more than +cap (n=30: +37%, n=44: +55%).
  speedRate: 0.012, speedFrom: 6, speedCap: 0.55,
  // Seconds a wave may keep spawning/walking before the next one starts anyway (the previous keeps coming).
  pressBase: 40, pressDrop: 0.4, pressMin: 24,
  // Breaks: first, every fifth, the rest by stage of the game (the source's are 7-10 s on Normal).
  // guided game (opts.guide): waves 3-8 scaled so no wave of 1-9 is more than ~1.6x the one before (tests/guide.test.mjs GD-12)
  firstBreak: 10, guideBreak: 24, softOpen: 0.55, guideRamp: 0.002, thiefHp: 1.0, thiefGold: 40, guideBreakMul: 2.5, guideBossHp: { 10: 1.6, 20: 2.4 }, guideBossBounty: 100, callHp: 0.5, callRate: 1, callGrow: 0.25, softCurve: { 3: 0.25, 4: 0.376, 5: 0.276, 6: 0.429, 7: 0.65, 8: 0.9 }, bigBreak: 9, breaks: [4, 4, 3, 3],
  // Every extra seat in co-op: more and tougher enemies, a little more gold per kill. One seat is x1 on all of it.
  seat: { hp: 0.04, count: 0.2, bounty: 0.2 },
  capCreeps: 72,                 // most monsters one wave may bring (phones draw sprites; the rest go into more hp)
  spawnSeconds: 17,              // a wave is poured out over about this long
  openWaves: 2, rampWaves: 16,                  // waves 1 and 2 are plain grunts so the first minute teaches the road
};

// hp is x the squad's per-creep base; spd x road speed; plate = flat damage taken off every hit (as a share of the base hp, so it
// always matters to the tier of tower you own at that point); shield = a ward worth this much of its own hp that mends when unhit.
export const TYPES = {
  grunt:    { hp: 1,    spd: 1,    n: 30, name: 'Grunt' },
  runner:   { hp: 0.36, spd: 1.7,  n: 54, name: 'Zippit',    note: 'a fast swarm; splash and slows catch it' },
  brute:    { hp: 3.3,  spd: 0.72, n: 9,  name: 'Bumble',    plate: 0.085, note: 'armoured; weak hits bounce, big hits count' },
  flyer:    { hp: 0.55, spd: 1.2,  n: 26, name: 'Puff',      fly: true, note: 'flies straight at the castle; cannon splash barely touches it' },
  medic:    { hp: 2.3,  spd: 0.9,  n: 8,  name: 'Mender',    aura: true, note: 'mends everything near it; kill it first' },
  splitter: { hp: 2.4,  spd: 0.95, n: 8,  name: 'Blobbo',    kids: 3, note: 'bursts into three minis when it dies' },
  burrower: { hp: 1.3,  spd: 1.05, n: 16, name: 'Digger',    burrow: true, note: 'dives under the road and cannot be hit' },
  warden:   { hp: 1.6,  spd: 0.9,  n: 13, name: 'Shellback', shield: 0.9, note: 'a ward soaks the first hits and mends when left alone' },
  mini:     { hp: 0.3,  spd: 1.3,  n: 0,  name: 'Mini' },
  thief:    { hp: 1,    spd: 6.5,  n: 0,  name: 'Thief',     note: 'small, golden and very fast: catch him for 40 gold, or he takes a life and 40 gold' },
};
// Bosses, one every 10th wave, in this order (then round again, tougher: the wave number does that).
export const BOSSES = [
  { id: 'bossBrute',   name: 'Gorgon Bruiser',  hp: 1, spd: 0.62, plate: 0.16, note: 'a wall of plate' },
  { id: 'bossQueen',   name: 'Brood Queen',     hp: 0.9, spd: 0.7, kids: 6, aura: true, note: 'bursts into six when she falls' },
  { id: 'bossWyrm',    name: 'Storm Wyrm',      hp: 0.8, spd: 1.05, fly: true, shield: 0.5, note: 'flies over the road with a ward' },
  { id: 'bossWarlord', name: 'Warlord Grix',    hp: 1, spd: 0.8, aura: true, shield: 0.6, burrow: true, note: 'mends the army, wards and dives' },
  { id: 'bossTitan',   name: 'Elder Colossus',  hp: 1.1, spd: 0.66, plate: 0.2, shield: 0.4, aura: true, note: 'everything at once' },
];
const ROT = [['grunt', 'runner'], ['grunt', 'brute'], ['runner', 'flyer'], ['grunt', 'medic', 'splitter'], ['brute', 'burrower'],
  ['flyer', 'warden', 'runner'], ['splitter', 'brute', 'medic'], ['burrower', 'warden', 'flyer'], ['runner', 'splitter'], ['brute', 'medic', 'runner']];
const EARLY = { 3: ['grunt', 'runner'], 4: ['grunt', 'brute'], 5: ['runner', 'grunt'], 6: ['grunt', 'medic'], 7: ['grunt', 'splitter'], 8: ['runner', 'flyer'], 9: ['grunt', 'burrower'] };
const ELITE_TYPES = ['brute', 'splitter', 'warden', 'medic', 'burrower', 'flyer'];

export const heat = (n) => 1 + TUNE.heatA * Math.pow(Math.max(0, n - TUNE.heatFrom), TUNE.heatP) + TUNE.earlyA * earlyShape(n);
// the opening lean: grows over waves 3-6 (the waves where a player who stopped building is found out), then fades out by earlyEnd so the late curve is the late curve
function earlyShape(n) { const up = Math.min(Math.max(0, n - 2), TUNE.earlyN), peak = 2 + TUNE.earlyN; return n <= peak ? up : Math.max(0, TUNE.earlyN * (TUNE.earlyEnd - n) / (TUNE.earlyEnd - peak)); }
export const speedMul = (n) => 1 + Math.min(TUNE.speedCap, Math.max(0, n - (TUNE.speedFrom || 0)) * TUNE.speedRate);
export const pressure = (n) => (n < TUNE.pressFrom ? 1e9 : Math.max(TUNE.pressMin, TUNE.pressBase - n * TUNE.pressDrop));
export const seatMul = (players, n = 99) => { const k = Math.max(0, (players || 1) - 1) * Math.min(1, TUNE.seatEarly + (1 - TUNE.seatEarly) * Math.max(0, n - 2) / 8); return { hp: 1 + TUNE.seat.hp * k, count: 1 + TUNE.seat.count * k, bounty: 1 + TUNE.seat.bounty * k }; };
export function breakFor(n, last, base) {
  if (n === 1) return TUNE.firstBreak;
  if (n === last + 1) return 40;
  if ((n - 1) % 5 === 0) return TUNE.bigBreak;
  return n <= 10 ? TUNE.breaks[0] : n <= 30 ? TUNE.breaks[1] : TUNE.breaks[2 + (n > 45 ? 1 : 0)];
}
export const rankOf = (n) => (n % 10 === 0 ? 'boss' : n % 5 === 0 && n >= TUNE.eliteFrom ? 'elite' : 'wave');
// the guided game's bosses are tougher at waves 10 and 20 (and a boss pays a bounty when it falls: sim.js); other modes are unchanged
export const bossHpMul = (n) => { const k = Object.keys(TUNE.guideBossHp).map(Number).filter((w) => w <= n).sort((a, b) => b - a)[0]; return k ? TUNE.guideBossHp[k] : 1; };
export const bossFor = (n) => BOSSES[(Math.floor(n / 10) - 1) % BOSSES.length];

// The kinds of monster wave n brings (for the banner and the wave preview).
export function kindsOf(n, rank = rankOf(n), short = false) {
  if (n <= TUNE.openWaves) return ['grunt'];
  const k = (EARLY[n] || ROT[(n - 10) % ROT.length]).slice();
  const r = rank;
  if (r === 'boss') k.unshift(bossFor(n).id);
  if (r === 'elite') k.unshift('elite:' + (short ? 'brute' : ELITE_TYPES[(n / 5 - 1) % ELITE_TYPES.length]));
  return k;
}

// info = sim.waveInfo(g, n) (hp already has the difficulty in it, bounty is per creep). Returns { queue, gap, kinds }.
// opts.short (the ?short=1 game): five small waves, wave 4 brings one elite pack, and a wave is poured out in about 5 s.
function planCore(info, n, players, opts = {}) {
  const sm = seatMul(players, n), H = heat(n) * sm.hp * (opts.hpMul || 1) * (opts.soft && n > 8 ? 1 + TUNE.guideRamp * (n - 8) : 1), S = speedMul(n);
  const rank = opts.short ? (n === 4 ? 'elite' : 'wave') : rankOf(n), tw = opts.twist || null;
  const kinds = tw ? tw.kinds.slice() : kindsOf(n, rank, !!opts.short).filter((k) => !k.includes('boss') && !k.startsWith('elite'));
  const baseHp = info.hp, pool = info.bounty * 30 * sm.bounty;              // gold a wave pays, as it always did, split by hp share
  const groups = [];
  const ramp = Math.min(1, TUNE.rampStart + (1 - TUNE.rampStart) * Math.max(0, n - 2) / TUNE.rampWaves);
  const count = (t, k, share, kind) => Math.max(1, Math.round(t.n * share * sm.count * (rank === 'wave' ? 1 : 0.7) * 1.15 / k * (kind === 'grunt' ? 1 : ramp) * (opts.short ? 0.5 : 1) * (opts.soft && TUNE.softCurve[n] ? TUNE.softCurve[n] : 1)));
  const bulky = info.ability === 'bulky';
  for (const kind of kinds) {
    const t = TYPES[kind];
    let c = count(t, kinds.length, 1, kind), hp = baseHp * H * t.hp;
    if (tw && kind === tw.fixed) c = tw.fixedCount(n);                                                // the twist keeps its special few
    else if (opts.scale) c = Math.max(1, Math.round(c * opts.scale));                                  // and the rest is scaled to the wave's strength
    if (n <= TUNE.openWaves) c = Math.round((n === 1 ? 12 : 16) * sm.count * (opts.short ? 0.5 : 1) * (opts.soft && n <= 2 ? TUNE.softOpen : 1));
    if (kind === 'grunt' && bulky) { c = Math.ceil(c / 2); hp *= 2; }
    groups.push({ kind, t, c, hp, spd: t.spd * S, ability: kind === 'grunt' ? info.ability : null, rank: 'wave', pos: tw && kind === tw.fixed ? tw.pos : null });
  }
  if (rank === 'elite') {
    const kind = opts.short ? 'brute' : ELITE_TYPES[(n / 5 - 1) % ELITE_TYPES.length], t = TYPES[kind];
    groups.unshift({ kind, t, c: 2 + Math.floor(n / 12) + Math.floor((players || 1) / 2), hp: baseHp * H * t.hp * TUNE.eliteHp, spd: t.spd * S * 0.9, ability: null, rank: 'elite' });
  }
  if (rank === 'boss') {
    const b = bossFor(n);
    groups.push({ kind: b.id, t: { ...b, n: 0 }, c: 1, hp: baseHp * H * 30 * TUNE.bossPool * b.hp * (opts.soft ? bossHpMul(n) : 1), spd: b.spd * S, ability: null, rank: 'boss', boss: true, atFrac: 0.35 });
  }
  // the thief (guided game): from wave 5, every third wave, ONE small golden creep that runs for the castle; 40 gold if he is caught, a life and 40 gold if he is not
  const thief = !!(opts.soft && !opts.noThief && thiefWave(n));
  // total creeps capped for phones: the rest becomes health
  let total = groups.reduce((a, g) => a + g.c, 0);
  if (total > TUNE.capCreeps) { const f = TUNE.capCreeps / total; for (const g of groups) if (g.rank === 'wave') { const nc = Math.max(1, Math.round(g.c * f)); g.hp *= g.c / nc; g.c = nc; } total = groups.reduce((a, g) => a + g.c, 0); }
  // gold by hp share
  const sumHp = groups.reduce((a, g) => a + g.hp * g.c, 0);
  for (const g of groups) g.gold = pool * (g.hp * g.c / sumHp) * (g.rank === 'wave' ? 1 : 1.2) / g.c;
  if (thief) groups.push({ kind: 'thief', t: TYPES.thief, c: 1, hp: baseHp * H * TUNE.thiefHp, spd: TYPES.thief.spd * S, ability: null, rank: 'wave', gold: TUNE.thiefGold, atFrac: 0.5 });
  // merge: each unit gets a slot in [0,1) by its place in its group, then sort (a mix, with the boss coming in after the first third)
  const slots = [];
  for (const g of groups) for (let i = 0; i < g.c; i++) slots.push({ at: g.pos === 'front' ? (i + 0.5) / g.c * 0.02 : g.pos === 'mid' ? 0.5 + (i - (g.c - 1) / 2) * 0.03 : g.atFrac !== undefined ? g.atFrac : (i + 0.5 + (g.rank === 'elite' ? 0.3 * g.c : 0)) / (g.rank === 'elite' ? g.c * 1.6 : g.c), g });
  slots.sort((a, b) => a.at - b.at || (a.g.kind < b.g.kind ? -1 : 1));
  const gap = Math.max(0.12, Math.min(0.6, (opts.short ? 5 : TUNE.spawnSeconds) / slots.length));
  const queue = slots.map(({ g }) => {
    const t = g.t;
    return { type: g.kind, hp: Math.round(g.hp), bounty: g.gold, spd: g.spd, armor: info.armor, ability: g.ability, fly: !!t.fly || (info.fly || false), rank: g.rank,
      plate: t.plate ? Math.round(baseHp * t.plate * TUNE.plateMul) : 0, shield: t.shield ? Math.round(g.hp * t.shield) : 0, aura: !!t.aura, kids: t.kids || 0, burrow: !!t.burrow, gap: g.t.spd > 1.5 ? gap * 0.6 : gap };
  });
  return { queue, gap, kinds: tw ? kinds : kindsOf(n), rank, count: queue.length, twist: tw ? tw.id : null, thief };
}

// Twists (guided game, opts.soft): from wave 4 every third wave has ONE clear twist, with the same total strength (number x health x speed) as the wave it replaces,
// so the 1.6x climb of the early waves holds: a rush of runners, a shielded Shellback in front, a Mender in the middle. Boss waves are their own twist.
export const TWISTS = [
  { id: 'rush',   name: 'Runner rush',  text: 'Zippit swarm',       kinds: ['runner'],         fixed: null,     fixedCount: () => 0,                       pos: null,    pic: 'runner' },
  { id: 'shield', name: 'Shield wall',  text: 'Shellback leads',     kinds: ['grunt', 'warden'], fixed: 'warden', fixedCount: (n) => 1 + Math.floor(n / 12), pos: 'front', pic: 'warden' },
  { id: 'healer', name: 'Healer pack',  text: 'Mender inside', kinds: ['grunt', 'medic'],  fixed: 'medic',  fixedCount: (n) => 1 + Math.floor(n / 12), pos: 'mid',   pic: 'medic' },
];
export const thiefWave = (n) => n >= 3 && n % 3 === 0 && n % 10 !== 0;        // 3, 6, 9, 12, 15, 18, 21, 24: the first one is certain by wave 3, then every third wave (never a boss wave)
export function twistOf(n) {
  if (n < 4 || n % 3 !== 1 || n % 10 === 0) return null;
  return TWISTS[(((n - 4) / 3) - (n > 10 ? 1 : 0)) % 3];
}
// the gold thief is a bonus creep on top of the wave and is not counted in its strength (one very fast unit would swamp the average speed)
export const strengthOf = (queue) => { const q = queue.filter((x) => x.type !== 'thief'); return q.reduce((a, x) => a + x.hp, 0) * (q.reduce((a, x) => a + x.spd, 0) / Math.max(1, q.length)); };
export function planWave(info, n, players, opts = {}) {
  const guided = opts.soft && info.ability !== 'boss';
  const tw = guided && !opts.noTwist ? twistOf(n) : null, th = guided && !opts.noThief && thiefWave(n);
  const run = (o) => planCore(info, n, players, { ...opts, ...o });
  if (!tw && !th) return run({ noThief: true });
  // a twist or a thief changes the make-up of the wave, never its total strength: the rest of the pack is scaled until it matches the plain wave
  const want = strengthOf(run({ noThief: true, noTwist: true, twist: null }).queue);
  let lo = 0.05, hi = 4, best = null;
  for (let i = 0; i < 16; i++) {
    const mid = (lo + hi) / 2, p = run({ noThief: !th, twist: tw, scale: mid }), st = strengthOf(p.queue);
    if (st <= want * 1.005 && (!best || best.st > want * 1.005 || st > best.st) || !best) best = { p, st };
    if (st < want) lo = mid; else hi = mid;
  }
  return best.p;
}

// Names for the wave banner and the next-wave line: "Zippit, Puff", an elite pack as "Elite Bumble", a boss by its own name.
export function kindNames(n, kinds = kindsOf(n)) {
  return kinds.map((k) => (k.startsWith('elite:') ? 'Elite ' + TYPES[k.slice(6)].name : TYPES[k] ? TYPES[k].name : (BOSSES.find((b) => b.id === k) || {}).name)).filter(Boolean);
}
