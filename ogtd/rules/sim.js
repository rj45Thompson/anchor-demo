// OG Tower Defense rules. No rendering, no DOM, no clock: a game is a plain JSON object,
// changed only by command(g, cmd) and step(g). That is what lets it be saved and, later, networked.
import { TOWERS, WAVES } from './data.js';
import { ELS, multiplier, CANNON_BOOST } from './elements.js';
import { rand } from './rng.js';
import { classicBoard, pointAt } from './board.js';
import { mazeBoard, mazeInit, mazeMoveCreep, mazePlace, mazeRemove, mazeCheck, mazeFlies } from './maze.js';
import { SPECIALS, DEFAULT_MODE, AREAS } from './specials.js';
import { planWave, pressure, breakFor, TUNE } from './threat.js';
import { newPerks, perkMul, offerPerks, advise, PERKS, leakCost, hintSpot } from './guide.js';

export const HZ = 30, DT = 1 / HZ;
export const TOWER = Object.fromEntries(TOWERS.map((t) => [t.id, t]));
export const TARGET_MODES = ['closest', 'farthest', 'lowest', 'highest', 'oldest', 'newest'];
export const DIFF = {
  normal: { name: 'Normal', breakMul: 1, hp: 1, bounty: 1.093, express: 1.159, breaks: [7, 8, 9, 10] },
  hard: { name: 'Hard', breakMul: 0.85, hp: 1.3, bounty: 1.095, express: 1.162, breaks: [5, 6, 7, 8] },
  veryhard: { name: 'Very Hard', breakMul: 0.7, hp: 1.6, bounty: 1.097, express: 1.165, breaks: [3, 4, 5, 6] },
  insane: { name: 'Insane', breakMul: 0.55, hp: 2, bounty: 1.099, express: 1.168, breaks: [1, 1, 1, 1] },
};
export const BOSS_ABILITIES = ['undead', 'fast', 'regen', 'healer', 'bulky', 'mechanical', 'timelapse', 'vengeance', 'split', 'image'];
export const TOWER_RADIUS = 64;
const BASE_SPEED = 300, INTEREST_EVERY = 15, INTEREST_RATE = 0.02;

export function newGame(opts = {}) {
  const o = { mode: 'classic', diff: 'normal', express: false, chaos: false, rush: false, random: false, seed: 1, players: 1, source: false, short: false, guide: false, ...opts };
  if (o.short) o.waves = o.waves || 5;
  const board = o.mode === 'maze' ? mazeBoard() : classicBoard();
  const g = {
    v: 1, opts: o, board, rng: o.seed | 0, t: 0, tick: 0, nextId: 1,
    gold: o.short ? 900 : o.express ? 600 : 250, frac: 0, lives: o.short ? 20 : 50, startLives: o.short ? 20 : 50,
    picks: o.express ? 2 : 1, picksUsed: 0, essence: 0,
    elem: { fire: 0, water: 0, nature: 0, earth: 0, light: 0, dark: 0 },
    last: o.waves || (o.express ? 30 : 55), order: [], wave: 0, phase: 'break', timer: o.short ? 5 : o.express ? 45 : o.source || o.versus ? 30 : o.guide ? TUNE.guideBreak : TUNE.firstBreak,
    live: {}, completed: 0, won: false, boss: 0, kills: 0,
    interest: { t: INTEREST_EVERY, on: false, leaked: [] },
    perks: o.guide ? newPerks() : null, choice: null, creeps: [], towers: [], shots: [], areas: [], events: [],
  };
  g.order = waveOrder(g);
  if (o.guide) g.events.push({ e: 'incoming', ...adviseWave(g, 1) });
  if (o.mode === 'maze') mazeInit(g);
  if (o.random) while (g.picks > 0) randomPick(g);
  return g;
}

function waveOrder(g) {
  const n = g.last, idx = [...Array(n).keys()];
  if (g.opts.chaos) for (let i = n - 3; i > 0; i--) { const j = Math.floor(rand(g) * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  return idx;
}

export function waveHp(g, n) {
  return Math.round(g.opts.express ? 200 * Math.pow(1.295, n - 1) : 75 * Math.pow(1.168, n - 1));
}
export function waveBounty(g, n) {
  const d = DIFF[g.opts.diff];
  return Math.floor(g.opts.express ? Math.pow(d.express, n + 10) : Math.pow(d.bounty, n + 5));
}
export function waveInfo(g, n) {
  if (n > g.last && !g.opts.waves) return { n, armor: 'composite', ability: 'boss', boss: n - g.last, hp: waveHp(g, g.last + 1) * DIFF[g.opts.diff].hp * Math.pow(1.3, n - g.last), count: 30, bounty: 0 };
  const w = WAVES[g.order[n - 1]];
  const bulky = w.ability === 'bulky';
  const info = { n, armor: w.armor, ability: w.ability, hp: Math.round(waveHp(g, n) * DIFF[g.opts.diff].hp * (bulky ? 2 : 1)), count: bulky ? 15 : 30, bounty: waveBounty(g, n) * (bulky ? 2 : 1), gap: bulky ? 1 : 0.5 };
  if (g.board.kind === 'maze' && mazeFlies(n)) info.fly = true;
  return info;
}
// What wave n will bring and what beats it, from the same plan startWave will play (opts.guide).
export function adviseWave(g, n) {
  n = Math.max(1, Math.min(n, g.opts.waves ? g.last : n));
  const info = waveInfo(g, n);
  const plan = g.opts.source || info.ability === 'boss' ? null : planWave(info, n, g.activeSeats || g.opts.players, { short: g.opts.short, soft: g.opts.guide });
  return advise(info, plan, n);
}
// "Send the next wave now" in the guided game pays gold in proportion to the break time saved (the number written on the button).
export function callBonus(g) {
  if (!g.opts.guide || g.phase !== 'break') return 0;
  const n = g.wave + 1, rate = TUNE.callRate * (1 + TUNE.callGrow * n);
  return Math.max(0, Math.floor(Math.max(0, g.timer - 0.5) * rate));
}
// ...and the price: from wave 3 on, a wave that is called early has this much more health (written on the button). Waves 1 and 2 stay gentle.
export const callPenalty = (g) => (g.opts.guide && g.wave + 1 >= 3 ? TUNE.callHp : 0);
export const TAIL_SPEED = 3;
// The last enemies of a wave never make anyone wait: with nothing left to spawn and two or fewer on the road, the game runs at least TAIL_SPEED times as fast.
export function tailHurry(g) {
  if (g.phase !== 'wave') return false;
  let n = 0;
  for (const k in g.live) if (g.live[k].left > 0) return false;
  for (const c of g.creeps) if (c.kind !== 'guardian' && !c.dead && !c.gone) n++;
  return n >= 1 && n <= 2;
}
export function breakBefore(g, n) {
  if (g.opts.short) return n === 1 ? 5 : 8;
  if (!g.opts.source && !g.opts.express && !g.opts.versus) return Math.max(1, Math.round(breakFor(n, g.last) * DIFF[g.opts.diff].breakMul * (g.opts.guide ? TUNE.guideBreakMul : 1)));
  if (n === 1) return g.opts.express ? 45 : 30;
  if (n === g.last + 1) return 60;
  if ((n - 1) % 5 === 0) return 30;
  const b = DIFF[g.opts.diff].breaks;
  return n <= 10 ? b[0] : n <= 30 ? b[1] : n <= 45 ? b[2] : b[3];
}

// The opening element, picked for the player so the first screen is the map and not a menu. Swappable until the first tower stands (command 'swap').
export function autoPick(g, el = 'fire') {
  if (g.picks <= 0 || g.picksUsed > 0 || g.opts.random) return false;
  if (!command(g, { c: 'pick', el }).ok) return false;
  g.auto = el; return true;
}

export function addGold(g, x) {
  if (g.perks) g.earned = (g.earned || 0) + x;          // guided game: gold earned in total (tests compare the pace of a player who calls waves early)
  const whole = Math.floor(x);
  g.gold += whole;
  g.frac += x - whole;
  if (g.frac >= 1 - 1e-9) { const k = Math.floor(g.frac + 1e-9); g.gold += k; g.frac = Math.max(0, g.frac - k); }
}

// ---------------------------------------------------------------- creeps
export function spawnCreep(g, spec) {
  const c = {
    id: g.nextId++, wave: spec.wave, armor: spec.armor, ability: spec.ability || null, kind: spec.kind || 'wave', element: spec.element || null,
    hp: spec.hp, max: spec.hp, bounty: spec.bounty || 0, d: 0, x: 0, y: 0, leg: 0, fly: !!spec.fly, born: g.t, loopUntil: 0,
    slows: {}, dots: [], amps: {}, stunUntil: 0, noStunUntil: 0, immuneUntil: 0, down: 0, revived: false,
    healed: 0, regenT: 0, fastT: 0, hist: [], lapsed: false, expire: spec.expire || 0, next: 0, speed: BASE_SPEED,
    type: spec.type || null, rank: spec.rank || 'wave', spd: spec.spd || 1, plate: spec.plate || 0, shield: spec.shield || 0, shieldMax: spec.shield || 0, shieldHit: -9,
    aura: !!spec.aura, auraT: 0, kids: spec.kids || 0, burrow: !!spec.burrow, hidden: false, dive: 0, surfaceAt: 0,
  };
  if (c.burrow) c.dive = g.t + 1.2 + (g.nextId % 5) * 0.5;
  if (c.ability === 'mechanical') c.next = g.t + 1 + rand(g) * 5;
  if (c.ability === 'image') c.next = g.t + 5;
  if (spec.owner !== undefined) c.owner = spec.owner;
  if (spec.at) { c.d = spec.at.d; c.x = spec.at.x; c.y = spec.at.y; c.leg = spec.at.leg; }
  else placeAtStart(g, c);
  g.creeps.push(c);
  return c;
}
function placeAtStart(g, c) {
  c.d = 0; c.leg = 0; delete c.wx;
  [c.x, c.y] = g.board.kind === 'maze' ? g.board.points[0] : pointAt(g.board, 0);
}

function startWave(g) {
  const n = g.wave + 1;
  g.wave = n; g.phase = 'wave'; g.timer = 0;
  const info = waveInfo(g, n);
  if (info.ability === 'boss') g.boss = info.boss;
  const plan = g.opts.source || info.ability === 'boss' ? null : planWave(info, n, g.activeSeats || g.opts.players, { short: g.opts.short, soft: g.opts.guide, hpMul: g.rushHp || 1 });
  g.rushHp = 1;
  g.live[n] = { left: plan ? plan.queue.length : info.count, spawned: 0, gap: info.gap || 0.5, cool: 0, info, at: g.t };
  if (plan) { g.live[n].queue = plan.queue; g.live[n].plan = { kinds: plan.kinds, rank: plan.rank, count: plan.count }; }
  if (plan && plan.rank === 'boss' && !g.opts.short) {            // a warning 4 s of game time before the first boss spawns (at the wave start if it comes sooner), once per boss wave
    let t = 0, i = 0; for (; i < plan.queue.length && plan.queue[i].rank !== 'boss'; i++) t += plan.queue[i].gap;
    const b = plan.queue[i];
    if (b) g.live[n].warn = { at: Math.max(0, t - 4), boss: b.type, spawnIn: t };
  }
  if (!g.interest.on && n === 1) g.interest.on = true;
  const adv = plan && (plan.twist || plan.thief) ? advise(info, plan, n) : null;
  g.events.push({ e: 'wave', n, armor: info.armor, ability: info.ability, rank: plan ? plan.rank : 'wave', kinds: plan ? plan.kinds : null, twist: adv ? adv.twist : null, thief: adv ? adv.thief : null });
}

function spawnTick(g) {
  for (const k in g.live) {
    const w = g.live[k];
    if (w.warn && g.t - w.at >= w.warn.at - 1e-9) { g.events.push({ e: 'bossWarn', n: w.info.n, boss: w.warn.boss, in: Math.max(0, Math.round(w.warn.spawnIn - (g.t - w.at))) }); delete w.warn; }
    if (w.left <= 0) continue;
    w.cool -= DT;
    if (w.cool > 1e-9) continue;
    if (w.queue) {
      const q = w.queue[w.spawned];
      w.cool += q.gap;
      spawnCreep(g, { ...q, wave: w.info.n, bounty: q.bounty * (g.opts.rush ? 1.25 : 1), kind: 'wave' });
      w.left--; w.spawned++;
      if (q.rank !== 'wave') g.events.push({ e: 'bigspawn', n: w.info.n, type: q.type, rank: q.rank });
      if (q.type === 'thief') g.events.push({ e: 'thiefSpawn', n: w.info.n });
      continue;
    }
    w.cool += w.gap;
    const i = w.info;
    let ability = i.ability, hp = i.hp, bounty = i.bounty;
    if (ability === 'boss') {
      ability = BOSS_ABILITIES[w.spawned % BOSS_ABILITIES.length];
      if (ability === 'bulky') hp *= 2;
    }
    if (g.opts.rush) bounty *= 1.25;
    spawnCreep(g, { wave: i.n, armor: i.armor, ability, hp, bounty, fly: i.fly, kind: i.boss ? 'boss' : 'wave' });
    w.left--; w.spawned++;
  }
}

function waveProgress(g) {
  for (const k of Object.keys(g.live)) {
    const n = +k, w = g.live[k];
    if (w.left > 0) continue;
    if (g.creeps.some((c) => c.wave === n && c.kind !== 'guardian' && c.kind !== 'image')) continue;
    delete g.live[k];
    completeWave(g, n);
  }
  if (g.phase !== 'wave') return;
  const cur = g.live[g.wave];
  const spawnedAll = !cur || cur.left <= 0;
  const ready = g.opts.rush ? spawnedAll : !cur;
  if (!ready && !g.opts.source && !g.opts.rush && cur && cur.left <= 0 && g.wave < g.last && g.t - cur.at >= pressure(g.wave)) { startWave(g); return; }
  if (ready) {
    if (g.wave >= g.last && g.opts.waves) { g.phase = 'done'; return; }
    if (g.wave > g.last) { if (!cur) startWave(g); return; }          // boss waves follow at once
    if (g.opts.rush && g.wave === g.last && cur) return;
    g.phase = 'break'; g.timer = breakBefore(g, g.wave + 1);
    g.events.push({ e: 'break', n: g.wave + 1 });
    if (g.opts.guide && g.wave + 1 <= g.last) g.events.push({ e: 'incoming', ...adviseWave(g, g.wave + 1) });
  }
}

function completeWave(g, n) {
  g.completed++;
  g.interest.leaked = g.interest.leaked.filter((w) => w !== n);
  g.events.push({ e: 'cleared', n });
  if (n <= g.last) {
    const every = g.opts.express ? 3 : 5, lastPick = g.opts.express ? 27 : 50;
    if (n % every === 0 && n <= lastPick) { g.picks++; g.events.push({ e: 'pick' }); if (g.opts.random) randomPick(g); }
    if (!g.opts.express && (n === 50 || n === 55)) { g.essence++; g.events.push({ e: 'essence' }); }
  }
  if (g.opts.guide && n % 2 === 1 && n < g.last) {               // a choice between two real upgrades after waves 1, 3, 5, ...
    const o = offerPerks(g, rand);
    if (o.length === 2) { g.choice = { n, opts: o }; g.events.push({ e: 'choice', n, opts: o }); }
  }
  if (n === g.last && !g.won && g.lives > 0) { g.won = true; g.events.push({ e: 'win' }); }
}

function leak(g, c) {
  if (c.kind === 'image') { c.hp = 0; c.gone = true; return; }
  if (c.kind === 'sent') { // MP-08: a life, and the enemy is spent; the match gives that life to whoever sent it
    c.hp = 0; c.gone = true;
    g.lives = Math.max(0, g.lives - 1);
    g.events.push({ e: 'leak', lives: g.lives, cost: 1, owner: c.owner });
    if (g.lives <= 0 && g.phase !== 'lost') { g.phase = 'lost'; g.events.push({ e: 'lost' }); }
    return;
  }
  let cost = c.kind === 'guardian' || c.kind === 'boss' || c.rank === 'boss' ? 3 : c.rank === 'elite' ? 2 : 1;
  if (c.ability === 'bulky') cost *= 2;
  if (g.opts.guide) cost = leakCost(c);
  g.lives = Math.max(0, g.lives - cost);
  if (c.kind !== 'guardian' && g.live[c.wave] && !g.interest.leaked.includes(c.wave)) g.interest.leaked.push(c.wave);
  let stolen = 0;
  if (g.opts.guide && c.type === 'thief') { stolen = Math.min(g.gold, TUNE.thiefGold); g.gold -= stolen; }      // the thief takes gold as well as a life
  g.events.push({ e: 'leak', lives: g.lives, cost, type: c.type, rank: c.rank, x: c.x, y: c.y, stolen });
  if (g.opts.guide) {                  // spent at the castle: one leak, one price (the old game sent it round the road again, so one enemy could cost many lives)
    c.hp = 0; c.gone = true;
    if (!g.hinted && g.lives > 0) { g.hinted = true; const sp = hintSpot(g, canPlace); if (sp) g.events.push({ e: 'hint', ...sp }); }   // once per game: where to build
  } else { placeAtStart(g, c); c.loopUntil = g.t + 10; c.hist = []; }
  if (g.lives <= 0 && g.phase !== 'lost') { g.phase = 'lost'; g.events.push({ e: 'lost' }); }
}

export function creepSpeed(g, c) {
  if (c.down > 0 || c.stunUntil > g.t) return 0;
  const k = c.spd * (c.hidden ? 1.5 : 1);
  if (c.ability === 'fast' && c.fastT >= 3 - 1e-6) return 750 * k;
  let s = BASE_SPEED * perkMul(g, 'slow', -1);
  for (const key in c.slows) if (c.slows[key].until > g.t) s *= 1 - c.slows[key].pct;
  return Math.max(50, s) * k;
}

function creepTick(g) {
  for (const c of g.creeps) {
    if (c.hp <= 0 || c.dead || c.gone) continue;
    if (c.expire && g.t >= c.expire) { c.hp = 0; c.gone = true; continue; }
    if (c.down > 0) {
      c.down -= DT;
      if (c.down <= 1e-9) { c.down = 0; c.hp = Math.round(c.max * 0.5); g.events.push({ e: 'rise', id: c.id }); }
      continue;
    }
    for (let i = c.dots.length - 1; i >= 0; i--) {
      const d = c.dots[i];
      if (!d) continue;
      d.acc += DT;
      const over = g.t >= d.until - 1e-9;
      if (d.acc >= 0.5 - 1e-9 || over) {
        const amount = d.dps * d.acc;
        d.acc = 0;
        if (over) c.dots.splice(i, 1);
        hurt(g, c, amount, d.el, towerById(g, d.src));
        if (c.hp <= 0 || c.dead || c.down > 0) break;
      }
    }
    if (c.hp <= 0 || c.dead || c.down > 0) continue;
    if (c.type) typeTick(g, c);
    switch (c.ability) {
      case 'fast': c.fastT += DT; if (c.fastT >= 4 - 1e-6) c.fastT = 0; break;
      case 'regen':
        c.regenT += DT;
        if (c.regenT >= 0.5 - 1e-9) {
          c.regenT = 0;
          if (c.hp < c.max && c.healed < c.max) {
            const h = Math.min(c.max * 0.0125, c.max - c.hp, c.max - c.healed);
            c.hp += h; c.healed += h;
          }
        }
        break;
      case 'mechanical':
        if (g.t >= c.next) { c.next = g.t + 8; c.slows = {}; c.dots = []; c.amps = {}; c.stunUntil = 0; c.purgedAt = g.t; delete c.napalm; c.immuneUntil = g.t + 2; g.events.push({ e: 'shield', id: c.id }); }
        break;
      case 'image':
        if (g.t >= c.next && c.kind !== 'image') { c.next = g.t + 15; spawnCreep(g, { wave: c.wave, armor: c.armor, kind: 'image', hp: c.max, expire: g.t + 10, at: { d: c.d, x: c.x, y: c.y, leg: c.leg } }); }
        break;
      case 'timelapse':
        if (!c.lapsed && g.tick % 3 === 0) { c.hist.push([g.t, c.hp, c.d, c.x, c.y, c.leg]); while (c.hist.length > 1 && c.hist[1][0] <= g.t - 5) c.hist.shift(); }
        break;
    }
    if (c.frost && g.t >= c.frost.until) { c.hp = Math.min(c.max, c.hp + c.frost.hp); delete c.frost; }
    const v = creepSpeed(g, c);
    c.speed = v;
    if (v <= 0) continue;
    if (g.board.kind === 'maze') { if (mazeMoveCreep(g, c, v * DT)) leak(g, c); }
    else if (c.fly) {                                                       // a flyer ignores the road: straight from the portal to the castle
      const [sx, sy] = pointAt(g.board, 0), [ex, ey] = pointAt(g.board, g.board.length), len = Math.hypot(ex - sx, ey - sy);
      c.d += v * DT;
      if (c.d >= len) leak(g, c);
      else { c.x = sx + (ex - sx) * c.d / len; c.y = sy + (ey - sy) * c.d / len; }
    } else {
      c.d += v * DT;
      if (c.d >= g.board.length) leak(g, c);
      else [c.x, c.y] = pointAt(g.board, c.d);
    }
    if (g.phase === 'lost') return;
  }
}

// What the new monsters do on their own: menders mend, diggers dive, wards mend when left alone.
function typeTick(g, c) {
  if (c.burrow) {
    if (c.hidden) { if (g.t >= c.surfaceAt) { c.hidden = false; c.dive = g.t + 4.5; g.events.push({ e: 'surface', id: c.id, x: c.x, y: c.y }); } }
    else if (g.t >= c.dive) { c.hidden = true; c.surfaceAt = g.t + 1.6; g.events.push({ e: 'dive', id: c.id, x: c.x, y: c.y }); }
  }
  if (c.aura) {
    c.auraT += DT;
    if (c.auraT >= 0.5 - 1e-9) {
      c.auraT = 0;
      let n = 0;
      for (const o of inRadius(g, c.x, c.y, 380)) if (o !== c && o.hp < o.max && o.kind !== 'guardian') { o.hp = Math.min(o.max, o.hp + o.max * (o.rank === 'wave' ? 0.022 : 0.008)); n++; }
      if (n) g.events.push({ e: 'mend', id: c.id, n });
    }
  }
  if (c.shieldMax && c.shield < c.shieldMax && g.t - c.shieldHit > 3) c.shield = Math.min(c.shieldMax, c.shield + c.shieldMax * 0.12 * DT);
}

// ---------------------------------------------------------------- damage
export function towerById(g, id) {
  for (const t of g.towers) if (t.id === id) return t;
  return null;
}
export function targetable(c) { return c.hp > 0 && c.down <= 0 && !c.dead && !c.gone && !c.hidden; }
export function inRadius(g, x, y, r) {
  const out = [], r2 = r * r;
  for (const c of g.creeps) if (targetable(c) && (c.x - x) ** 2 + (c.y - y) ** 2 <= r2) out.push(c);
  return out;
}

// Deal damage to one creep. DMG-03: element, then all "takes more" effects added up and applied once, then round.
// The element tag (guided game): "x3 STRONG!" on the first right hit, "WEAK" on the first x1/2 hit, "VERY WEAK" on the first x1/3 hit; once per kind per WAVE (at most 3 a wave),
// and at a boss once per 5 s per kind, because that is where the element decides 5-8x. Plain foes and plain towers never tag.
export const TAG_BOSS_EVERY = 5;
function effectTag(g, c, m) {
  const state = m > 1 ? 'good' : m < 0.4 ? 'weak3' : m < 0.95 ? 'half' : null; if (!state) return;
  const seen = g.fxTag || (g.fxTag = { wave: -1, at: {} });
  if (c.rank === 'boss') { const last = seen.at['b' + state]; if (last !== undefined && g.t - last < TAG_BOSS_EVERY) return; seen.at['b' + state] = g.t; }
  else { if (seen.wave !== g.wave) { seen.wave = g.wave; seen.w = {}; } if (seen.w[state]) return; seen.w[state] = true; }
  g.events.push({ e: 'fxhit', state, x: c.x, y: c.y, boss: c.rank === 'boss' });
}
export function hurt(g, c, raw, el, t, o = {}) {
  if (!targetable(c) || g.t < c.immuneUntil || !(raw > 0)) return 0;
  let dmg = raw;
  if (t) dmg *= towerDamageMult(g, t);
  if (!o.pure) {
    const fxm = multiplier(el, c.armor, !!g.opts.guide);
    dmg *= fxm;
    if (g.opts.guide && el !== 'composite' && c.armor !== 'composite') effectTag(g, c, fxm);
    let amp = 0;
    for (const k in c.amps) if (c.amps[k].until > g.t) amp += c.amps[k].pct;
    dmg *= 1 + amp;
  }
  dmg = Math.round(dmg + 1e-9);
  if (dmg <= 0) return 0;
  if (c.ability === 'timelapse' && !c.lapsed && g.t - c.born >= 5 && c.hp - dmg <= c.max * 0.25 && c.hist.length) {
    const h = c.hist[0];
    c.lapsed = true; delete c.wx; c.hp = h[1]; c.d = h[2]; c.x = h[3]; c.y = h[4]; c.leg = h[5]; c.hist = [];
    g.events.push({ e: 'lapse', id: c.id });
    return 0;
  }
  if (c.fly && o.area) dmg = Math.max(1, Math.round(dmg * 0.4));                   // splash barely reaches a flyer
  if (c.fly && t && TOWER[t.type].fam === 'ARCHER') dmg = Math.round(dmg * 1.35);   // arrows love them
  if (c.plate) dmg = Math.max(Math.ceil(dmg * 0.2), dmg - c.plate);                // plate turns small hits away
  if (c.shield > 0) {
    c.shieldHit = g.t;
    const a = Math.min(c.shield, dmg);
    c.shield -= a; dmg -= a;
    if (c.shield <= 0) g.events.push({ e: 'unshield', id: c.id, x: c.x, y: c.y });
    if (dmg <= 0) return 0;
  }
  const before = c.hp;
  c.hp -= dmg;
  if (c.ability === 'split' && c.hp > 0 && c.hp <= c.max * 0.5) {
    c.ability = null;
    const half = Math.ceil(c.max / 2);
    c.max = half; c.hp = Math.min(c.hp, half); c.bounty /= 2;
    const twin = spawnCreep(g, { wave: c.wave, armor: c.armor, kind: c.kind, hp: half, bounty: c.bounty, fly: c.fly, at: { d: Math.max(0, c.d - 60), x: c.x, y: c.y, leg: c.leg } });
    twin.hp = c.hp;
    g.events.push({ e: 'split', id: c.id });
  }
  if (c.hp <= 0) kill(g, c, t, dmg - before);
  return Math.min(dmg, before);
}

function kill(g, c, t, overkill) {
  c.hp = 0;
  if (c.ability === 'undead' && !c.revived) {
    c.revived = true; c.down = 3; c.hp = 1; c.dots = []; c.slows = {};
    g.events.push({ e: 'down', id: c.id, x: c.x, y: c.y });
    return;
  }
  c.dead = true;
  if (c.kids) for (let k = 0; k < c.kids; k++) {
    const kid = spawnCreep(g, { type: 'mini', wave: c.wave, armor: c.armor, kind: 'wave', hp: Math.max(1, Math.round(c.max * (c.kids > 3 ? 0.1 : 0.2))), bounty: c.bounty * 0.15, spd: 1.35 * (c.spd > 0.8 ? 1 : 1.1), fly: false, at: { d: Math.max(0, c.d - 50 * k), x: c.x, y: c.y, leg: c.leg } });
    if (c.wx !== undefined) { kid.wx = c.wx; kid.wy = c.wy; }
  }
  if (c.ability === 'healer') for (const o of inRadius(g, c.x, c.y, 300)) if (o !== c) o.hp = Math.min(o.max, o.hp + o.max * 0.18);
  if (c.ability === 'vengeance') for (const w of g.towers) if ((w.x - c.x) ** 2 + (w.y - c.y) ** 2 <= 250 * 250) w.weakUntil = g.t + 10;
  if (c.kind === 'guardian') {
    g.elem[c.element] = Math.min(3, g.elem[c.element] + 1);
    g.events.push({ e: 'element', el: c.element, level: g.elem[c.element] });
  }
  if (c.napalm && c.napalm.until > g.t) g.areas.push({ kind: 'boom', x: c.x, y: c.y, r: 350, at: g.t + 0.1, dmg: c.napalm.per * c.napalm.n, el: c.napalm.el, src: c.napalm.src });
  let b = c.kind === 'boss' || c.kind === 'image' || c.kind === 'guardian' ? 0 : c.bounty;
  const sp = t ? SPECIALS[TOWER[t.type].fam] : null;
  if (t) {
    t.kills++;
    if (sp && sp.bounty) b *= sp.bounty(t);
  }
  if (b > 0) addGold(g, b * perkMul(g, 'gold'));
  if (g.opts.guide && c.rank === 'boss' && TUNE.guideBossBounty > 0) { g.gold += TUNE.guideBossBounty; g.events.push({ e: 'bossBounty', x: c.x, y: c.y, gold: TUNE.guideBossBounty }); }      // a boss pays when she falls
  if (c.kind !== 'image') g.kills++;
  g.events.push({ e: 'die', id: c.id, x: c.x, y: c.y, gold: Math.floor(b), type: c.type, rank: c.rank });
  if (sp && sp.kill) sp.kill(g, t, c, overkill);
}

export function towerDamageMult(g, t) {
  let m = perkMul(g, 'dmg');
  if (g.opts.guide && TOWER[t.type].fam === 'CANNON') m *= CANNON_BOOST;
  if (t.buffDmg && t.buffDmg.until > g.t) m *= 1 + t.buffDmg.pct;
  if (t.weakUntil > g.t) m *= 0.9;
  const sp = SPECIALS[TOWER[t.type].fam];
  if (sp && sp.mult) m *= sp.mult(g, t);
  return m;
}

// TWR-05: half the damage inside the outer radius, the other half inside the inner one.
export function splash(g, t, x, y, dmg, el, full, half, o) {
  const outer = inRadius(g, x, y, half);
  for (const c of outer) {
    const d2 = (c.x - x) ** 2 + (c.y - y) ** 2;
    hurt(g, c, d2 <= full * full ? dmg : dmg / 2, el, t, { ...o, area: true });
  }
  return outer;
}

// ---------------------------------------------------------------- towers
export function pickTarget(g, t, mode = t.mode, range = null) {
  const R = (range ?? rangeOf(g, t)) + TOWER_RADIUS, R2 = R * R;
  let best = null, bk = Infinity, bestFlagged = null, fk = Infinity;
  for (const c of g.creeps) {
    if (!targetable(c)) continue;
    const d2 = (c.x - t.x) ** 2 + (c.y - t.y) ** 2;
    if (d2 > R2) continue;
    let k;
    switch (mode) {
      case 'farthest': k = -d2; break;
      case 'lowest': k = c.hp; break;
      case 'highest': k = -c.hp; break;
      case 'oldest': k = c.id; break;
      case 'newest': k = -c.id; break;
      default: k = d2;
    }
    if ((mode === 'oldest' || mode === 'newest') && c.loopUntil > g.t) { if (k < fk) { fk = k; bestFlagged = c; } continue; }
    if (k < bk) { bk = k; best = c; }
  }
  return best || bestFlagged;
}
export function rangeOf(g, t) {
  const def = TOWER[t.type], sp = SPECIALS[def.fam];
  return (sp && sp.range ? sp.range(g, t) : def.range) * perkMul(g, 'range');
}
export function intervalOf(g, t) {
  const def = TOWER[t.type], sp = SPECIALS[def.fam];
  let i = sp && sp.interval ? sp.interval(g, t) : def.interval;
  if (t.buffSpeed && t.buffSpeed.until > g.t) i /= 1 + t.buffSpeed.pct;
  return i / perkMul(g, 'speed');
}

export function fire(g, t, target, o = {}) {
  const def = TOWER[t.type];
  const s = { id: g.nextId++, src: t.id, type: t.type, target: target ? target.id : 0, x: t.x, y: t.y, x0: t.x, y0: t.y, tx: target ? target.x : o.tx, ty: target ? target.y : o.ty, speed: def.proj || 0, dmg: def.dmg, el: def.el, born: g.t, ...o };
  if (!s.speed) { g.events.push({ e: 'zap', src: t.id, x0: t.x, y0: t.y, x: s.tx, y: s.ty, el: s.el }); impact(g, s, target); return; }
  g.shots.push(s);
  g.events.push({ e: 'shot', src: t.id, el: s.el });
}

function impact(g, s, target) {
  const t = towerById(g, s.src);
  const def = TOWER[s.type];
  const sp = SPECIALS[def.fam];
  if (sp && sp.hit) return sp.hit(g, t, s, target, def);
  defaultHit(g, t, s, target, def);
}
export function defaultHit(g, t, s, target, def, dmg = s.dmg) {
  if (def.splash) { g.events.push({ e: 'splash', x: s.tx, y: s.ty, r: def.splash[1], el: s.el }); return splash(g, t, s.tx, s.ty, dmg, s.el, def.splash[0], def.splash[1]); }
  if (target) { g.events.push({ e: 'hit', id: target.id, x: s.tx, y: s.ty, el: s.el }); hurt(g, target, dmg, s.el, t); }
  return target ? [target] : [];
}

function towerTick(g, byId) {
  for (let i = g.towers.length - 1; i >= 0; i--) {
    const t = g.towers[i];
    if (t.cloneUntil && g.t >= t.cloneUntil) { removeTower(g, t); continue; }
    if (t.busy > 0) { t.busy -= DT; if (t.busy <= 1e-9) { t.busy = 0; t.prev = null; g.events.push({ e: 'built', id: t.id }); } continue; }
    const def = TOWER[t.type], sp = SPECIALS[def.fam];
    if (sp && sp.tick) sp.tick(g, t, def);
    if (t.cool > 0) t.cool -= DT;
    if (t.cool > 1e-9) continue;
    if (t.ground) {
      t.cool = Math.max(t.cool + intervalOf(g, t), 0.02);
      if (sp && sp.groundFire) sp.groundFire(g, t, def); else fire(g, t, null, { tx: t.ground[0], ty: t.ground[1] });
      t.shotAt = g.t; t.face = Math.atan2(t.ground[1] - t.y, t.ground[0] - t.x);
      continue;
    }
    let target = null;
    const R = rangeOf(g, t) + TOWER_RADIUS;
    if (t.target && (t.forced || (sp && sp.hold))) {
      const c = byId.get(t.target);
      if (c && targetable(c) && (c.x - t.x) ** 2 + (c.y - t.y) ** 2 <= R * R) target = c;
    }
    if (!target) target = pickTarget(g, t);
    if (!target) { t.cool = 0; continue; }
    t.target = target.id;
    t.face = Math.atan2(target.y - t.y, target.x - t.x);
    if (sp && sp.attack) { if (sp.attack(g, t, target, def) === false) { t.cool = 0; continue; } }
    else fire(g, t, target);
    t.shotAt = g.t;
    t.cool = Math.max(t.cool + intervalOf(g, t), 0.02);
  }
}

function shotTick(g, byId) {
  const keep = [], now = g.shots; g.shots = [];
  for (const s of now) {
    const c = s.target ? byId.get(s.target) : null;
    if (c && targetable(c)) { s.tx = c.x; s.ty = c.y; }
    const dx = s.tx - s.x, dy = s.ty - s.y, d = Math.hypot(dx, dy), m = s.speed * DT;
    if (d <= m + 8) { s.x = s.tx; s.y = s.ty; impact(g, s, c && targetable(c) ? c : null); }
    else { s.x += dx / d * m; s.y += dy / d * m; keep.push(s); }
  }
  g.shots = keep.concat(g.shots);
}

function areaTick(g) {
  const now = g.areas; g.areas = [];
  const keep = [];
  for (const a of now) {
    const t = towerById(g, a.src);
    if (AREAS[a.kind]) { if (AREAS[a.kind](g, a, t)) keep.push(a); continue; }
    if (a.kind === 'boom' || a.kind === 'aftershock') {
      if (g.t < a.at) { keep.push(a); continue; }
      if (a.kind === 'boom') for (const c of inRadius(g, a.x, a.y, a.r)) hurt(g, c, a.dmg, a.el, t);
      else splash(g, t, a.x, a.y, a.dmg, a.el, a.full, a.half);
      g.events.push({ e: 'splash', x: a.x, y: a.y, r: a.r || a.half, el: a.el });
      continue;
    }
    if (a.kind === 'pool' || a.kind === 'tornado') {
      if (a.kind === 'tornado') {
        if (!a.fixed) {
          let c = g.creeps.find((q) => q.id === a.follow && targetable(q));
          if (!c) { let bd = Infinity; for (const q of g.creeps) if (targetable(q)) { const d = (q.x - a.x) ** 2 + (q.y - a.y) ** 2; if (d < bd) { bd = d; c = q; } } if (c) a.follow = c.id; }
          if (c) { const dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy), m = 450 * DT; if (d > m) { a.x += dx / d * m; a.y += dy / d * m; } else { a.x = c.x; a.y = c.y; } }
        }
        for (const q of inRadius(g, a.x, a.y, a.r)) q.slows.tornado = { pct: a.slow, until: g.t + 0.2 };
      }
      if (g.t >= a.next - 1e-9) {
        a.next += 1;
        for (const c of inRadius(g, a.x, a.y, a.r)) hurt(g, c, a.dmg, a.el, t);
      }
      if (g.t < a.until - 1e-9) keep.push(a);
      continue;
    }
    if (a.kind === 'burn') {
      a.acc += DT;
      const over = g.t >= a.until - 1e-9;
      if (a.acc >= 0.5 - 1e-9 || over) {
        const c = g.creeps.find((q) => q.id === a.on && targetable(q));
        if (c) { a.x = c.x; a.y = c.y; }
        for (const q of inRadius(g, a.x, a.y, a.r)) hurt(g, q, a.dps * a.acc, a.el, t);
        a.acc = 0;
      }
      if (!over) keep.push(a);
    }
  }
  g.areas = keep.concat(g.areas);
}

// ---------------------------------------------------------------- the clock
export function step(g) {
  if (g.phase === 'lost') return g;
  g.t += DT; g.tick++;
  if (g.phase === 'break') {
    g.timer -= DT;
    if (g.timer <= 1e-9) startWave(g);
  }
  spawnTick(g);
  creepTick(g);
  if (g.phase === 'lost') return g;
  const byId = new Map();
  for (const c of g.creeps) byId.set(c.id, c);
  towerTick(g, byId);
  for (const c of g.creeps) if (!byId.has(c.id)) byId.set(c.id, c);
  shotTick(g, byId);
  areaTick(g);
  g.creeps = g.creeps.filter((c) => !c.dead && !c.gone);
  waveProgress(g);
  const it = g.interest;
  if (it.on && !it.leaked.length && g.completed < 55) {
    it.t -= DT;
    if (it.t <= 1e-9) {
      it.t += INTEREST_EVERY;
      const gain = Math.floor(g.gold * INTEREST_RATE);
      g.gold += gain;
      g.events.push({ e: 'interest', gold: gain });
    }
  }
  return g;
}

// ---------------------------------------------------------------- commands
// What a tower or upgrade costs in this game. Versus plays on a smaller purse (opts.price).
export function priceOf(g, def) {
  const p = g.opts.price ? Math.max(1, Math.round(def.step * g.opts.price)) : def.step;
  return g.perks ? Math.max(1, Math.round(p * perkMul(g, 'cheap', -1))) : p;
}
export function meets(g, def) {
  for (const e in def.req) if (g.elem[e] < def.req[e]) return false;
  return true;
}
export function buildable(g) {
  return TOWERS.filter((d) => ['ARCHER', 'CANNON', 'PRISM'].includes(d.id) || (ELS.includes(d.fam.toLowerCase()) && d.tier === 1));
}
export function sellValue(g, t) {
  if (t.clone) return 0;
  if (g.opts.random) return t.invested;
  const def = TOWER[t.type];
  if (def.fam === 'ARCHER' || def.fam === 'CANNON') return def.tier > 1 ? Math.ceil(t.invested * 0.98 - 1e-9) : Math.round(t.invested * 0.98);
  return Math.round(t.invested * 0.9);
}
export function canPlace(g, cx, cy) {
  if (g.board.kind === 'maze') return mazeCheck(g, cx, cy);
  const b = g.board;
  if (!Number.isInteger(cx) || !Number.isInteger(cy) || cx < 0 || cy < 0 || cx >= b.cols || cy >= b.rows) return 'outside';
  if (b.blocked.includes(cx + ',' + cy)) return 'lane';
  if (g.towers.some((t) => t.cx === cx && t.cy === cy)) return 'taken';
  return null;
}
export function makeTower(g, type, cx, cy) {
  const def = TOWER[type], b = g.board;
  const x = b.kind === 'maze' ? (cx + 1) * b.cell : (cx + 0.5) * b.tile;
  const y = b.kind === 'maze' ? (cy + 1) * b.cell : (cy + 0.5) * b.tile;
  return { id: g.nextId++, type, cx, cy, x, y, invested: priceOf(g, def), kills: 0, cool: 0, busy: 1, prev: null, mode: DEFAULT_MODE[def.fam] || 'closest', target: 0, forced: false, ground: null, weakUntil: 0, face: Math.PI / 2, shotAt: -9, s: {} };
}
export function removeTower(g, t) {
  g.towers.splice(g.towers.indexOf(t), 1);
  if (g.board.kind === 'maze' && !t.clone) mazeRemove(g, t.cx, t.cy);
  g.events.push({ e: 'gone', id: t.id });
}
function randomPick(g) {
  const open = ELS.filter((e) => g.elem[e] < 3);
  if (!open.length || g.picks <= 0) { g.picks = 0; return; }
  const e = open[Math.floor(rand(g) * open.length)];
  g.picks--; g.picksUsed++; g.elem[e]++;
  g.events.push({ e: 'element', el: e, level: g.elem[e] });
}

const fail = (why) => ({ ok: false, why });
export function command(g, c) {
  if (g.phase === 'lost') return fail('lost');
  switch (c.c) {
    case 'build': {
      const def = TOWER[c.type];
      if (!def || !buildable(g).includes(def)) return fail('type');
      if (!meets(g, def)) return fail('element');
      if (g.essence < def.essence) return fail('essence');
      if (g.gold < priceOf(g, def)) return fail('gold');
      const no = canPlace(g, c.cx, c.cy);
      if (no) return fail(no);
      g.gold -= priceOf(g, def); g.essence -= def.essence; g.auto = null;
      const t = makeTower(g, c.type, c.cx, c.cy);
      t.essence = def.essence;
      g.towers.push(t);
      if (g.board.kind === 'maze') mazePlace(g, c.cx, c.cy);
      g.events.push({ e: 'placed', id: t.id });
      return { ok: true, id: t.id };
    }
    case 'upgrade': {
      const t = towerById(g, c.id);
      if (!t || t.busy > 0 || t.clone) return fail('tower');
      const def = TOWER[c.type];
      if (!def || !TOWER[t.type].up.includes(c.type)) return fail('type');
      if (!meets(g, def)) return fail('element');
      if (g.essence < def.essence) return fail('essence');
      if (g.gold < priceOf(g, def)) return fail('gold');
      g.gold -= priceOf(g, def); g.essence -= def.essence;
      t.prev = { type: t.type, invested: t.invested, essence: t.essence || 0, mode: t.mode };
      t.essence = (t.essence || 0) + def.essence;
      if (TOWER[t.type].fam !== def.fam) { t.mode = DEFAULT_MODE[def.fam] || 'closest'; t.ground = null; t.s = {}; }
      t.type = c.type; t.invested += priceOf(g, def); t.busy = 1;
      g.events.push({ e: 'placed', id: t.id });
      return { ok: true };
    }
    case 'cancel': {
      const t = towerById(g, c.id);
      if (!t || t.busy <= 0) return fail('tower');
      if (t.prev) {
        const def = TOWER[t.type];
        addGold(g, priceOf(g, def)); g.essence += def.essence;
        t.type = t.prev.type; t.invested = t.prev.invested; t.essence = t.prev.essence; t.mode = t.prev.mode; t.prev = null; t.busy = 0;
        g.events.push({ e: 'built', id: t.id });
      } else {
        addGold(g, t.invested); g.essence += t.essence || 0; removeTower(g, t);
      }
      return { ok: true };
    }
    case 'sell': {
      const t = towerById(g, c.id);
      if (!t || t.busy > 0) return fail('tower');
      const v = sellValue(g, t);
      addGold(g, v); g.essence += t.clone ? 0 : (t.essence || 0);
      removeTower(g, t);
      return { ok: true, gold: v };
    }
    case 'mode': {
      const t = towerById(g, c.id);
      if (!t || !TARGET_MODES.includes(c.mode)) return fail('tower');
      t.mode = c.mode; t.target = 0; t.forced = false;
      return { ok: true };
    }
    case 'focus': {
      const t = towerById(g, c.id);
      if (!t) return fail('tower');
      t.target = c.creep; t.forced = true; t.ground = null;
      return { ok: true };
    }
    case 'ground': {
      const t = towerById(g, c.id);
      if (!t) return fail('tower');
      const sp = SPECIALS[TOWER[t.type].fam];
      if (c.at) {
        if (!sp || !sp.canGround) return fail('type');
        const R = rangeOf(g, t) + TOWER_RADIUS;
        if ((c.at[0] - t.x) ** 2 + (c.at[1] - t.y) ** 2 > R * R) return fail('range');
        t.ground = [c.at[0], c.at[1]];
      } else t.ground = null;
      return { ok: true };
    }
    case 'support': {
      const t = towerById(g, c.id);
      if (!t) return fail('tower');
      t.s.pref = c.target || 0;
      return { ok: true };
    }
    case 'perk': {
      if (!g.choice || !g.choice.opts.includes(c.id)) return fail('choice');
      const p = PERKS.find((x) => x.id === c.id);
      g.perks[p.id]++;
      if (p.id === 'life') g.lives += p.per;
      g.events.push({ e: 'perk', id: p.id, name: p.name, level: g.perks[p.id] });
      g.choice = null;
      return { ok: true };
    }
    case 'call': {
      if (g.phase !== 'break') return fail('phase');
      const bonus = callBonus(g);
      g.timer = 0;
      if (callPenalty(g) > 0 && bonus > 0) g.rushHp = 1 + callPenalty(g);           // the price of the gold: the wave that comes early is tougher (not the first two waves)
      if (bonus > 0) { addGold(g, bonus); g.events.push({ e: 'call', bonus }); }
      return { ok: true, bonus };
    }
    case 'pick': {
      const e = c.el;
      if (!ELS.includes(e) || g.opts.random) return fail('element');
      if (g.picks <= 0) return fail('picks');
      const pending = g.creeps.filter((q) => q.kind === 'guardian' && q.element === e).length;
      if (g.elem[e] + pending >= 3 || pending) return fail('max');
      g.picks--;
      if (g.opts.express || g.opts.versus || g.picksUsed === 0) {
        g.picksUsed++; g.elem[e]++;
        g.events.push({ e: 'element', el: e, level: g.elem[e] });
        return { ok: true, instant: true };
      }
      g.picksUsed++;
      const hp = Math.round([600, 3000, 15000][g.elem[e]] * Math.pow(1.5, Math.floor(g.wave / 5)) * DIFF[g.opts.diff].hp);
      spawnCreep(g, { wave: 0, armor: e, kind: 'guardian', element: e, hp });
      g.events.push({ e: 'guardian', el: e });
      return { ok: true, instant: false };
    }
    case 'swap': {            // the opening element was picked for the player: change it until the first tower is up
      const old = g.auto;
      if (!old || g.towers.length || !ELS.includes(c.el) || c.el === old || g.picksUsed < 1) return fail('swap');
      g.elem[old] = 0; g.picks++; g.picksUsed--;
      const r = command(g, { c: 'pick', el: c.el });
      if (!r.ok) { g.elem[old] = 1; g.picks--; g.picksUsed++; return r; }
      g.auto = c.el;
      return r;
    }
    case 'essence': {
      if (g.picks <= 0 || g.opts.random) return fail('picks');
      const ok = ELS.some((e) => g.elem[e] >= 3) || ELS.every((e) => g.elem[e] >= 1);
      if (!ok) return fail('element');
      g.picks--; g.essence++;
      return { ok: true };
    }
  }
  return fail('unknown');
}
