// THAT TIME I HAD TO PROGRAM AN AI TO MINE AN ASTEROID - the rules, no DOM: a seeded world, the rule list that drives the drone,
// and the plain-words parser that turns "run home when hurt" into rules. index.html draws it; minebot.test.mjs checks it.
// The AI is an ordered rule list: the FIRST rule whose condition is true and whose action can be done now is what the drone does.
export const W = 640, H = 400, BASE = {x: 100, y: 200, r: 24};   // the base sits at the left, the veins start 110+ units away
const PULL = 0.45;
export const CAP = 14;   // ore per trip: the veins are far, so each trip carries more
export const WAVES = 10, WAVE_LEN = 22, FIRST_WAVE = 12;

export const CONDITIONS = {
  always: 'always',
  enemy_near: 'a pirate is near',
  enemy_close: 'a pirate is right on top of me',
  hull_low: 'my hull is low',
  base_hurt: 'the base is hurt',
  cargo_full: 'my cargo is full',
  cargo_some: 'I am carrying ore',
  at_base: 'I am at the base',
  wave_soon: 'a wave is landing',
  can_build: 'I can afford a turret',
  can_upgrade: 'I can afford a turret upgrade',
  can_improve: 'I can afford the robot improvement I am saving for',
};
export const ACTIONS = {MINE: 'mine the nearest ore', RICH: 'mine the richest ore my scanner sees', SELL: 'sell my ore at the base', SHOOT: 'shoot the nearest pirate', GUARD: 'guard the base', FLEE: 'run to the base', REPAIR: 'repair at the base', BUILD: 'build a turret', UPGRADE: 'upgrade a turret', IMPROVE: 'improve my robot', IDLE: 'do nothing'};
// the robot's own upgrades: the player picks which open one it saves for (one card, two choices)
export const IMPROVE = {
  drill: {name: 'Bigger drill', line: 'Digs faster, better ore', price: 80, from: 3},
  cargo: {name: 'Second cargo box', line: 'Carries more, tougher robot', price: 120, from: 5},
  tracks: {name: 'Faster tracks', line: 'Drives faster', price: 160, from: 7},
  scan: {name: 'Ore scanner', line: 'Shows what is in every rock', price: 120, from: 3, scan: 1},
  deep: {name: 'Deep scanner', line: 'Finds buried silver and ruby', price: 400, from: 5, needs: 'scan', scan: 2},
  far: {name: 'Far scanner', line: 'Finds rich ore further out', price: 800, from: 6, needs: 'deep', scan: 3},
  second: {name: 'Second drone', line: 'A second robot mines for you', price: 900, from: 6},
};
// the ore: copper lies near the base, silver further out, ruby out where the pirates come from. pay = how much more a load of it is worth
export const ORES = {copper: {name: 'Copper', pay: 1, stock: 6, back: 0.6, near: 120, deep: 170}, silver: {name: 'Silver', pay: 1.6, stock: 3, back: 0.12, near: 165, deep: 185}, ruby: {name: 'Ruby', pay: 2.4, stock: 2, back: 0.05, near: 230, deep: 120}};
// the big rock (base.js) plugs its own building, travel and storing in here; without it nothing below changes
export const HOOK = {};
export const PAY = {copper: 1, silver: 1.6, ruby: 2.4, core: 6};
export const knows = (w, o) => !!(o.seen || w.bot.scan);   // is it plain to see what this rock holds? a dug rock shows it, the scanner shows them all
export const openImprovements = (w) => w.big ? HOOK.openImprovements(w) : Object.keys(IMPROVE).filter((k) => !w.bot[k] && w.wave >= IMPROVE[k].from && (!IMPROVE[k].needs || w.bot[IMPROVE[k].needs]));
// the card shows two: the next scanner beside the next part for the robot
export const offerTwo = (w) => { const o = openImprovements(w), s = o.find((k) => IMPROVE[k].scan), r = o.filter((k) => !IMPROVE[k].scan); return s ? [r[0], s].filter(Boolean) : r.slice(0, 2); };
export const capOf = (w) => CAP + (w.bot.cargo ? 14 : 0);
export const mineOf = (w) => 5.5 * (w.bot.drill ? 11 / 5.5 : 1);
export const speedOf = (w) => 140 * (w.bot.tracks ? 210 / 140 : 1);
export function save(w, k) { if (IMPROVE[k] && openImprovements(w).includes(k)) { w.saving = k; return true; } return false; }
// the next turret step: every turret gets the first ($70) before any gets the second ($400, a double barrel). One UPGRADE rule serves both.
export function nextStep(w) { let t = null; for (const u of w.turrets) if ((u.lvl || 0) < 2 && (!t || (u.lvl || 0) < (t.lvl || 0))) t = u; return t ? {tu: t, cost: (t.lvl || 0) ? T.elite : T.upgrade} : null; }
const canImprove = (w) => w.big ? HOOK.canImprove(w) : !!w.saving && !w.bot[w.saving] && openImprovements(w).includes(w.saving) && w.money >= IMPROVE[w.saving].price;
export const STARTER = [{c: 'enemy_near', a: 'SHOOT'}, {c: 'hull_low', a: 'REPAIR'}, {c: 'cargo_full', a: 'SELL'}, {c: 'always', a: 'MINE'}];   // good enough to reach wave 5 untouched; the game teaches the rest (build, upgrade, improve)

const T = {drone: {hull: 100, cap: CAP, speed: 140, range: 105, dps: 30}, mine: 5.5, sellRate: 12, orePrice: 12, repairRate: 18, repairCost: 0.4, turret: 60, turrets: 4, elite: 400, eliteDps: 1.9, eliteRange: 165, turretRange: 120, turretDps: 26,
  upgrade: 70, upDps: 1.2, armourFrom: 6, armourTo: 7, armourEvery: 4, armourHp: 1, armourTake: 0.5, armourBite: 1};   // waves 6 and 7 bring armoured pirates: a plain turret does a third of its damage to them, an upgraded one full and more

export const everythingBought = (w) => w.turrets.length >= T.turrets && w.turrets.every((t) => (t.lvl || 0) > 1) && !!w.bot.drill && !!w.bot.cargo && !!w.bot.tracks && !!w.bot.far && !!w.drone2;   // from here on the money is the score
export const SHOP = {turretRange: T.turretRange, upDps: T.upDps, eliteDps: T.eliteDps, eliteRange: T.eliteRange};   // the numbers the purchase look shows
export const LATE = {from: 6, more: 0.3, hp: 0};
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function createWorld(seed = 1) {
  const w = {seed, rand: rng(seed), t: 0, money: 0, earned: 0, wave: 0, ore: [], hidden: [], ro: rng((seed ^ 0x5CA77E2) >>> 0), pirates: [], turrets: [], events: [], over: null, nextWave: FIRST_WAVE, sold: 0, kills: 0, deaths: 0,
    base: {hull: 100}, bot: {drill: false, cargo: false, tracks: false, scan: false, deep: false, far: false}, saving: null, drone: {x: BASE.x + 30, y: BASE.y, hull: T.drone.hull, cargo: 0, act: 'IDLE', rule: -1, fire: null, load: 0}};
  for (const k in ORES) for (let i = 0; i < ORES[k].stock; i++) spawnOre(w, k);
  while (w.hidden.length < 8) bury(w);
  return w;
}
function spawnOre(w, kind) {
  const k = ORES[kind], x = BASE.x + k.near + w.rand() * k.deep; w.ore.push({x, y: 55 + w.rand() * 290, amt: 20 + Math.floor(w.rand() * 25), kind});
}
// ore nobody can see yet: buried in the field (the deep scanner finds it) or beyond it (the far scanner).
function bury(w) {
  const far = w.hidden.filter((o) => o.need === 'far').length < 4, r = w.ro;
  w.hidden.push({x: BASE.x + (far ? 365 : 130) + r() * (far ? 85 : 220), y: 60 + r() * 280, amt: 24 + Math.floor(r() * 20), kind: r() < (far ? 0.75 : 0.45) ? 'ruby' : 'silver', need: far ? 'far' : 'deep'});
}
function findHidden(w, dt) {
  if (w.bot.deep) for (let i = w.hidden.length - 1; i >= 0; i--) { const o = w.hidden[i]; if (w.bot[o.need]) { w.hidden.splice(i, 1); o.found = w.t; o.seen = true; w.ore.push(o); w.found = (w.found || 0) + 1; } }
  const open = (w.bot.deep ? 4 : 0) + (w.bot.far ? 4 : 0), have = w.ore.filter((o) => o.need).length;
  if (open && have < open && w.ro() < dt * 0.12) { bury(w); }
}
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const nearest = (from, list) => list.reduce((b, o) => (!b || dist(from, o) < dist(from, b) ? o : b), null);
export const say = (w, msg) => w.events.push({t: w.t, msg});

export function holds(w, c) {
  const d = w.drone, p = nearest(d, w.pirates);
  switch (c) {
    case 'always': return true;
    case 'enemy_near': return !!p && dist(d, p) < 130;
    case 'enemy_close': return !!p && dist(d, p) < 55;
    case 'hull_low': return d.hull < T.drone.hull * 0.4;
    case 'base_hurt': return w.base.hull < 60;
    case 'cargo_full': return d.cargo >= capOf(w);
    case 'cargo_some': return d.cargo > 0;
    case 'at_base': return dist(d, BASE) < dockOf(w) + 6;
    case 'wave_soon': return w.big ? HOOK.waveSoon(w) : w.wave < WAVES && w.nextWave - w.t < 6;
    case 'can_build': return w.big ? HOOK.canBuild(w) : w.money >= T.turret && w.turrets.length < T.turrets;
    case 'can_upgrade': if (w.big) return HOOK.canUpgrade(w); { const n = nextStep(w); return !!n && w.money >= n.cost; }
    case 'can_improve': return canImprove(w);
    default: return false;
  }
}
// can this action be done right now? (an action that cannot is skipped, so a rule never leaves the drone standing about)
export function doable(w, a) {
  const d = w.drone;
  switch (a) {
    case 'RICH':
    case 'MINE': return d.cargo < capOf(w) && w.ore.length > 0;
    case 'GUARD': return w.pirates.length > 0 || holds(w, 'wave_soon');
    case 'SELL': return d.cargo > 0;
    case 'SHOOT': return w.pirates.length > 0;
    case 'REPAIR': return d.hull < T.drone.hull || (w.big ? HOOK.hurt(w) : w.base.hull < 100);
    case 'BUILD': return w.big ? HOOK.canBuild(w) : w.money >= T.turret && w.turrets.length < T.turrets;
    case 'UPGRADE': if (w.big) return HOOK.canUpgrade(w); { const n = nextStep(w); return !!n && w.money >= n.cost; }
    case 'IMPROVE': return canImprove(w);
    case 'FLEE': return true;   // at home it stays (and mends) while its rule holds
    default: return true;
  }
}
export function decide(w, rules) {
  let at = -1;
  for (let i = 0; i < rules.length; i++) if (CONDITIONS[rules[i].c] && ACTIONS[rules[i].a] && holds(w, rules[i].c) && doable(w, rules[i].a)) { at = i; break; }
  // once it has begun to sell at the base it finishes the hold: a full-cargo rule stops holding after one step of selling, and the drone flew off with the load (review 12-25, MINE-1). Shooting, fleeing and repairing still come first.
  if (w.drone.selling && w.drone.cargo > 0 && (at < 0 || rules[at].a === 'MINE' || rules[at].a === 'RICH')) { const k = rules.findIndex((r) => r.a === 'SELL'); if (k >= 0) return k; }
  return at;
}
export const go = (d, to, dt, speed = 140) => { const k = dist(d, to); if (k < 1) return true; const s = Math.min(k, speed * dt); d.x += (to.x - d.x) / k * s; d.y += (to.y - d.y) / k * s; return k - s < 1; };
export const DOCK = BASE.r + 10, BIGDOCK = 66, dockOf = (w) => (w && w.big ? BIGDOCK : DOCK);      // B57: the drone docks at the dome's edge, never inside it
export const DOCKWAIT = 0.3;      // B57: docking at the dome's edge is a shorter walk than the old walk to its centre: the drone spends the saved time at the dock (it turns to the dome, work lights on) so the shift keeps its old pace
const goHome = (d, dt, speed, w) => { if (w && w.big && dist(d, BASE) > BIGDOCK + 90) return HOOK.travel(w, d, BASE, dt, speed); const k = dist(d, BASE), ux = k ? (d.x - BASE.x) / k : 1, uy = k ? (d.y - BASE.y) / k : 0; return go(d, {x: BASE.x + ux * dockOf(w), y: BASE.y + uy * dockOf(w)}, dt, speed); };

// the best rock for this trip: what the free room would be worth, over the time it takes to get there, dig and carry it home
function richest(w, d, list, SPD, MINE, CAPW) {
  const room = Math.max(0.5, CAPW - d.cargo); let b = null, bs = -1;
  for (const o of list) { const m = Math.min(room, o.amt), s = m * PAY[o.kind || 'copper'] / ((dist(d, o) + dist(o, BASE)) / SPD + m / MINE + 1); if (s > bs) { bs = s; b = o; } }
  return b;
}
// one drone follows its first doable rule (w.drone is swapped to it, so every rule reads the right one)
export function drive(w, d, rules, dt, SPD, MINE, CAPW) {
  const DK = dockOf(w); d.fire = null;
  const i = decide(w, rules); d.rule = i; d.act = i < 0 ? 'IDLE' : rules[i].a; if (w.big && w.big.recall > w.t) { d.rule = -1; d.act = 'GUARD'; }   // called home by hand (big rock, dome in danger)
  (w.spent || (w.spent = {}))[d.act] = (w.spent[d.act] || 0) + dt;   // for the end card: what the shift was spent on
  const home = dist(d, BASE) < DK + 6;
  const baseAct = d.act === 'SELL' || d.act === 'REPAIR' || d.act === 'BUILD' || d.act === 'UPGRADE' || d.act === 'IMPROVE';
  if (!(baseAct && home)) { d.dockT = null; d.dockOk = false; d.docking = false; }
  else if (!d.dockOk) { if (d.dockT == null) d.dockT = DOCKWAIT; d.dockT -= dt; if (d.dockT > 0) { d.docking = true; goHome(d, dt, SPD, w); return; } d.dockOk = true; d.docking = false; }
  if (d.act === 'MINE' || d.act === 'RICH') {
    // two drones keep to their own ore: each skips the one the other is working on
    const t = w.tgt || (w.tgt = {}), mine = d.second ? 'b' : 'a', other = d.second ? 'a' : 'b';
    const all = w.big ? HOOK.field(w, d) : w.ore, list = w.drone2 && all.length > 1 ? all.filter((x) => x !== t[other]) : all;
    const o = d.act === 'RICH' && w.bot.scan ? (d.rich && list.includes(d.rich) ? d.rich : (d.rich = richest(w, d, list, SPD, MINE, CAPW))) : nearest(d, list); t[mine] = o;
    if (o && (w.big ? HOOK.travel(w, d, o, dt, SPD) : go(d, o, dt, SPD))) { const m = Math.min(MINE * (w.big ? HOOK.digRate(w, o) : 1) * dt, o.amt, CAPW - d.cargo); o.amt -= m; d.cargo += m; d.load = (d.load || 0) + m * PAY[o.kind || 'copper']; if (w.big) { d.hold = d.hold || {}; d.hold[o.kind] = (d.hold[o.kind] || 0) + m; } if (!o.seen) o.seen = true; if (o.amt <= 0.01) w.ore.splice(w.ore.indexOf(o), 1); }
  } else if (d.act === 'SELL') {
    if (goHome(d, dt, SPD, w) || home) { const m = Math.min(d.cargo, T.sellRate * (w.big ? 2 : 1) * dt), worth = d.cargo > 1e-9 ? m * (d.load == null ? 1 : d.load / d.cargo) : 0; d.cargo -= m; d.load = Math.max(0, (d.load || 0) - worth); d.rich = null; d.selling = d.cargo > 1e-6; if (w.big) HOOK.store(w, d, m); else { const pr = T.orePrice * (w.bot.drill ? 1.2 : 1); w.money += worth * pr; w.earned += worth * pr; w.paid = (w.paid || 0) + worth * pr; } w.sold += m; }
  } else if (d.act === 'FLEE') { goHome(d, dt, SPD * 1.25, w); if (dist(d, BASE) <= DK + 6) d.hull = Math.min(T.drone.hull, d.hull + 4 * dt); }   // at home it mends slowly, so running home is never a dead end (review 12-25, MINE-2)
  else if (d.act === 'REPAIR') {
    if (goHome(d, dt, SPD, w) || home) {
      if (w.big) { HOOK.mend(w, d, dt); return; }
      const dh = Math.min(T.repairRate * dt, T.drone.hull - d.hull); const cost = dh * T.repairCost;
      if (dh > 0 && w.money >= cost) { d.hull += dh; w.money -= cost; } else if (w.base.hull < 100) { w.base.hull = Math.min(100, w.base.hull + T.repairRate * dt * 0.5); }
    }
  } else if (d.act === 'BUILD') {
    if (goHome(d, dt, SPD, w) || home) {
      if (w.big) { HOOK.ruleBuild(w); return; }
      const a = w.turrets.length * 1.57 + 0.8; w.money -= T.turret;
      w.turrets.push({x: BASE.x + Math.cos(a) * 46, y: BASE.y + Math.sin(a) * 46}); say(w, 'Turret #' + w.turrets.length + ' online. It has opinions about pirates.');
    }
  } else if (d.act === 'UPGRADE') {
    if (goHome(d, dt, SPD, w) || home) {
      if (w.big) { HOOK.ruleUpgrade(w); return; }
      const n = nextStep(w);
      if (n && w.money >= n.cost) { const tu = n.tu; tu.lvl = (tu.lvl || 0) + 1; tu.up = true; w.money -= n.cost;
        say(w, 'Turret #' + (w.turrets.indexOf(tu) + 1) + (tu.lvl > 1 ? ' has a double barrel now. It has very strong opinions.' : ' upgraded. It now has stronger opinions.')); }
    }
  } else if (d.act === 'IMPROVE') {
    if (goHome(d, dt, SPD, w) || home) {
      const k = w.saving; if (k && canImprove(w)) { if (w.big) HOOK.payImprove(w, k); else w.money -= IMPROVE[k].price; w.bot[k] = true; if (k === 'second' && !w.drone2) w.drone2 = {x: BASE.x - 30, y: BASE.y, hull: T.drone.hull, cargo: 0, load: 0, second: true, act: 'IDLE', rule: -1, fire: null}; w.saving = null; w.improved = (w.improved || 0) + 1; w.lastImprove = IMPROVE[k].name.toUpperCase(); w.events.push({t: w.t, msg: IMPROVE[k].name + ' fitted. ' + IMPROVE[k].line + '.', improve: k}); }
    }
  } else if (d.act === 'GUARD') {   // stands on the side the wave comes from and shoots whoever comes in range
    const spot = w.big ? HOOK.guardSpot(w, d) : {x: BASE.x + 60, y: BASE.y}, p = nearest(d, w.pirates);
    if (w.big && dist(d, spot) > 200) HOOK.travel(w, d, spot, dt, SPD); else go(d, spot, dt, SPD);
    if (p && !p.cloak && dist(d, p) < T.drone.range * 1.45) { p.hp -= T.drone.dps * (w.big ? HOOK.guard() : 1) * (w.big ? HOOK.shot(w, p) : 1) * dt; d.fire = {x: p.x, y: p.y}; } else if (w.big && dist(d, spot) < 30) HOOK.mend(w, d, dt);   // nobody in range: it mends what is broken
  } else if (d.act === 'SHOOT') {
    const p = nearest(d, w.pirates);
    if (p) { if (dist(d, p) > T.drone.range * 0.9) go(d, p, dt, SPD); else { p.hp -= T.drone.dps * (w.big ? HOOK.shot(w, p) : 1) * dt; d.fire = {x: p.x, y: p.y}; } }
  }  { const k = dist(d, BASE); if (k < DK - 4) { const ux = k ? (d.x - BASE.x) / k : 1, uy = k ? (d.y - BASE.y) / k : 0; d.x = BASE.x + ux * (DK - 4); d.y = BASE.y + uy * (DK - 4); } }      // fighting or turning on the spot never puts it inside the dome
}
export function step(w, rules, dt = 0.05) {
  if (w.over) return w;
  if (w.big) return HOOK.step(w, rules, dt);
  w.t += dt; w.events.length = 0;
  const SPD = speedOf(w), MINE = mineOf(w), CAPW = capOf(w);
  if (w.t >= w.nextWave && w.wave < WAVES) {
    w.wave++; w.nextWave += WAVE_LEN;
    const n = 1 + Math.ceil(w.wave * 0.8) + (w.wave >= LATE.from ? Math.floor((w.wave - LATE.from + 1) * LATE.more) : 0);   // the late waves are bigger once the robot has been improved
    for (let i = 0; i < n; i++) {
      const side = Math.floor(w.rand() * 4), u = w.rand();
      const pos = [{x: u * W, y: -10}, {x: W + 10, y: u * H}, {x: u * W, y: H + 10}, {x: -10, y: u * H}][side];
      pos.x = pos.x > BASE.x ? BASE.x + (pos.x - BASE.x) * PULL : pos.x;   // the far side is closer to a base that sits at the left
      const armour = w.wave >= T.armourFrom && w.wave <= T.armourTo && i % T.armourEvery === 0, hp = (30 + w.wave * 6 + (w.wave >= LATE.from ? LATE.hp * (w.wave - LATE.from + 1) : 0)) * (armour ? T.armourHp : 1);
      w.pirates.push({...pos, hp, max: hp, armour});
    }
    say(w, 'Wave ' + w.wave + ': ' + n + ' pirate' + (n > 1 ? 's' : '') + ' arrive, with a flag and bad intentions.');
    if (w.wave === T.armourFrom) say(w, 'Some of them have bought armour. Your turrets will need an upgrade.');
  }
  const main = w.drone, drones = w.drone2 ? [w.drone, w.drone2] : [w.drone];
  for (const dr of drones) { w.drone = dr; drive(w, dr, rules, dt, SPD, MINE, CAPW); }
  w.drone = main;
  // the turrets shoot whoever is in range
  for (const tu of w.turrets) { const p = nearest(tu, w.pirates); if (p && dist(tu, p) < (tu.lvl > 1 ? T.eliteRange : T.turretRange)) { p.hp -= T.turretDps * (tu.lvl > 1 ? T.eliteDps : tu.up ? T.upDps : p.armour ? T.armourTake : 1) * dt; tu.fire = {x: p.x, y: p.y}; } else tu.fire = null; }
  // the pirates go for the drone if it is closer than the base, else the base
  for (const p of w.pirates) {
    const sp = 38 + w.wave * 2.5, dn = drones.reduce((a, b) => (dist(p, a) <= dist(p, b) ? a : b)), target = dist(p, dn) < dist(p, BASE) - 10 ? dn : BASE;
    if (dist(p, target) > (target === BASE ? BASE.r : 9)) go(p, target, dt, sp);
    else if (target !== BASE) dn.hull -= 9 * dt * (w.bot.cargo ? 0.7 : 1); else w.base.hull -= 2.5 * (p.armour ? T.armourBite : 1) * dt;
  }
  for (let k = w.pirates.length - 1; k >= 0; k--) if (w.pirates[k].hp <= 0) { w.pirates.splice(k, 1); w.kills++; w.money += 6; w.earned += 6; }
  for (const d of drones) if (d.hull <= 0) {
    w.deaths++; const fee = Math.min(w.money, 40); w.money -= fee; d.hull = T.drone.hull; d.cargo = 0; d.load = 0; d.rich = null; d.x = BASE.x + 30; d.y = BASE.y;
    say(w, 'Drone destroyed. Cargo lost, $' + Math.round(fee) + ' fee. HR has been notified.');
  }
  for (const k in ORES) if (w.ore.reduce((n, o) => n + (o.kind === k && !o.need ? 1 : 0), 0) < ORES[k].stock && w.rand() < dt * ORES[k].back) spawnOre(w, k);   // each kind comes back at its own pace, so a robot that takes the rich rocks is not left with a field of copper
  findHidden(w, dt);
  if (w.base.hull <= 0) { w.over = 'lost'; say(w, 'The base is gone. The pirates are renaming it.'); }
  else if (w.wave >= WAVES && !w.pirates.length) { w.over = 'won'; say(w, 'Contract complete. Pirates file a complaint.'); }
  return w;
}

/* ------------------------------------------------------------------------------------------ plain words -> rules
   Stand-in for the LLM coach (it is the same job: sentences in, a rule list out, to be read and edited by the player). */
const ACT = [[/\b(improve|better (drill|tracks|cargo)|bigger drill|faster tracks)\w*|\bupgrade (my |the )?(robot|drone|drill|tracks)/, 'IMPROVE'], [/\bupgrade\w*/, 'UPGRADE'], [/\b(sell|deliver|haul|unload|drop ?off|cash ?in)\b/, 'SELL'], [/\b(repair|fix|heal|patch)\b/, 'REPAIR'], [/\b(build|turret|tower|buy|defen[cs]e)\b/, 'BUILD'],
  [/\b(guard|protect|hold the (base|line))\b/, 'GUARD'], [/\b(flee|run|retreat|hide|escape|bail|head home|go home|return)\b/, 'FLEE'], [/\b(shoot|fight|attack|kill|fire|blast|destroy|zap)\b/, 'SHOOT'], [/\b(mine|dig|collect|gather|drill|grab)\b/, 'MINE']];
const COND = [[/\bwave\b.*\b(soon|coming|about|lands?|near)\b|\bbefore (a|the) wave\b/, 'wave_soon'], [/\b(on top|touching|very close|right next|adjacent|point.?blank)\b/, 'enemy_close'], [/\b(low (on )?(health|hull)|hurt|damaged|below half|dying|wounded|almost dead)\b/, 'hull_low'],
  [/\bbase\b.*\b(hurt|damaged|attack|under|low)\b|\bwhen the base\b/, 'base_hurt'], [/\b(full|loaded|packed|is full)\b/, 'cargo_full'], [/\b(carrying|have ore|got ore|holding)\b/, 'cargo_some'],
  [/\b(afford|rich|have money|enough money|cash|can buy)\b/, 'can_build'], [/\b(at (the )?base|at home|docked|home)\b/, 'at_base'], [/\b(pirate|enemy|enemies|attack|danger|threat|nearby|near|close|incoming|raid)\w*/, 'enemy_near']];
// "shoot pirates and mine rocks" is two orders, "when I am hurt and a pirate is near, run" is one: cut at "and" only between two different actions
function firstAct(s) {
  let act = null, at = 1e9;
  for (const [re, a] of ACT) { const m = s.match(re); if (m && m.index < at) { at = m.index; act = a; } }
  return act;
}
function orders(part) {
  const out = [];
  for (const bit of part.split(/\band\b|\balso\b|\bplus\b|&/)) {
    const last = out.length - 1, a = firstAct(bit), was = last < 0 ? null : firstAct(out[last]);
    if (last < 0 || (a && was && a !== was)) out.push(bit); else out[last] += ' and ' + bit;
  }
  return out;
}
export function parseWords(text) {
  const out = [];
  let carry = '';   // a clause with no action ("when my cargo is full,") lends its words to the next one ("sell it")
  for (const raw of String(text || '').toLowerCase().split(/[.;!\n]+|,|\bthen\b|\band then\b|\bbut\b/).flatMap(orders)) {
    const part = raw.trim(); if (!part) continue;
    let act = firstAct(part);
    if (!act) { carry += part + ' '; continue; }
    const s = carry + part; carry = '';
    let cond = 'always';
    for (const [re, c] of COND) if (re.test(s)) { cond = c; break; }
    if (act === 'MINE' && /\b(rich(est)?|best|valuable|rub(y|ies)|silver)\b/.test(part)) { act = 'RICH'; if (cond === 'can_build') cond = 'always'; }
    // "run when hurt" is a FLEE, "when hurt, repair" a REPAIR; a bare "defend" with a pirate near is a SHOOT
    if (act === 'UPGRADE' && cond === 'can_build') cond = 'can_upgrade';
    if (act === 'IMPROVE' && (cond === 'can_build' || cond === 'always')) cond = 'can_improve';
    if (act === 'BUILD' && /defen[cs]e/.test(s) && !/(turret|tower|build|buy)/.test(s)) { act = 'SHOOT'; if (cond === 'always') cond = 'enemy_near'; }
    if (!out.some((r) => r.c === cond && r.a === act)) out.push({c: cond, a: act});
  }
  // the specific rules go first, the catch-all ones last, otherwise "mine" would always win
  return out.map((r, i) => ({r, i})).sort((x, y) => (x.r.c === 'always') - (y.r.c === 'always') || x.i - y.i).map((x) => x.r);
}
// a sentence changes the jobs it talks about; the rules for every other job stay
export function programRules(old, told) {
  return [...told, ...old.filter((r) => !told.some((t) => t.a === r.a))].map((r) => ({...r})).sort((x, y) => (x.c === 'always') - (y.c === 'always'));
}
export const describe = (r) => (r.c === 'always' ? 'Always' : 'When ' + CONDITIONS[r.c]) + ', ' + ACTIONS[r.a];

// What a loss teaches: the ONE rule that matters most and is wrong or missing, most harmful first. It names the rule: a missing one is added; a rule that
// has the right condition but the wrong action is put right where it stands (the child is told which row).
const IDEAL = [
  {c: 'enemy_near', a: 'SHOOT', why: 'Your drone had no rule for pirates, so it mined while they took the base.', say: 'Teach it to shoot and go again'},
  {c: 'cargo_full', a: 'SELL', why: 'Its cargo is full and nothing tells it to sell, so the money never came.', say: 'Teach it to sell and go again'},
  {c: 'can_build', a: 'BUILD', why: 'You never told it to build turrets, so the base had nothing shooting back.', say: 'Teach it to build and go again'},
  {c: 'can_upgrade', a: 'UPGRADE', after: 3, why: 'The armoured pirates walked through your turrets, and you never told it to upgrade them.', say: 'Teach it to upgrade and go again'},
  {c: 'hull_low', a: 'REPAIR', why: 'It never goes home to repair when it is hurt, so it kept getting wrecked.', say: 'Teach it to repair and go again'},
];
export function nextLesson(rules, wave = 99) {
  for (const l of IDEAL) {
    if (wave < (l.after || 0)) continue;
    if (rules.some((r) => r.a === l.a && (l.a === 'SHOOT' || r.c === l.c))) continue;
    const wrongAt = rules.findIndex((r) => r.c === l.c && r.c !== 'always');
    return {...l, fixAt: wrongAt};   // fixAt >= 0: that row has the right condition and the wrong action
  }
  return null;
}
export function applyLesson(rules, l) {
  if (l.fixAt >= 0 && rules[l.fixAt]) { rules[l.fixAt] = {c: l.c, a: l.a}; return; }
  const at = rules.findIndex((r) => r.c === 'always');
  rules.splice(l.a === 'SHOOT' || at < 0 ? 0 : at, 0, {c: l.c, a: l.a});
}
