// TEAM VERSUS (RJ 12-10: "add team vs which is just [a platform fighter] basically"): the heroes fight each other, no boss.
// GENRE ONLY: percent damage, knockback that grows with it, ledges and blast zones, stocks - the mechanics of the platform-fighter genre; nothing
// (names, characters, stages, sounds, UI) is taken from any particular game.
//
// The mode is a flag on the fight: S.vs is null in a boss fight and every boss-fight line of sim.js behaves exactly as before. sim.js calls five
// hooks here (vsHurt, vsProj, vsShoot, vsTick, vsCpu) and one for the snapshot (vsSnap); everything about the mode lives in this file.
//
//   hero A's EXISTING move  ->  hurtBoss(...)  ->  (S.vs)  vsHurt  ->  finds the foe the move reaches  ->  strike()
//   strike():  percent += damage x PCT_PER (capped)   knockback = KB_BASE + KB_SCALE x percent x WT[weight]   (the classic curve)
//   past a blast zone (side, top, bottom): ring-out, a stock is lost, the hero comes back on a respawn pad, invulnerable for a moment
//   the last team with a stock wins; a time limit ends the match with the most stocks (then the most damage dealt) winning
//
// Units: x/y in sim units (the stage floor is y = 0, ARENA = 11 half-width of the old walkway). Speeds are the hero's launch speed in units/s; the world
// runs at WORLD_SPEED (0.48 since UC-SBF26) of real time, so a speed of 25 covers about 12 units a second of screen.
import {ROSTER, fx, ARENA, MAX_VS, addHero, platsOf, dmgMul, manaCost} from './sim.js';
import {fightXp} from './progress.js';

// ---- the numbers (tuned by sim.versus.test.mjs, which states what each one is for) ----
export const VS = {
  half: 12,            // the stage floor runs x = -12 .. 12 (the view's deck is 25 wide); past that a hero falls
  blastX: 22, blastTop: 20, blastBot: -12,   // the blast zones: past these a hero is out
  pctPer: .30,         // percent added per point of damage (a light ~3-4 %, a heavy ~9-16 %; capped at pctCap per hit)
  pctCap: 30,
  kbBase: 6,           // launch speed at 0 %
  kbScale: .16,        // launch speed added per percent per unit of move weight
  wt: [.6, .9, 1.5],   // move weight: light, medium, heavy (a special counts heavy when it is a big hit, else medium)
  ang: [.52, .70, .79],   // launch angle above the floor in radians (30, 40, 45 degrees)
  drag: .7 / .6,       // air drag on a launched hero, per WORLD second (the ground drags 4x); UC-SBF26: was .7 per real second at world speed .6, now on the world clock so the launch arc stays the one tuned here
  stunBase: .12, stunPer: .011, stunMax: .6,   // hit-stun (s): base + launch speed x per, up to max
  stocks: 3, stocksMax: 9,
  respawnDelay: 1.2, padY: 9, padTime: 1.8, padInv: 2.8, startInv: 1.5,
  killWindow: 4,       // a hit within this many seconds of a fall credits the fall as a KO
  coinPerKo: 15, coinWin: 50, coinLoss: 15,
};
export const TEAMS = [{n: 'RED', col: '#ff4d5e'}, {n: 'BLUE', col: '#38bdf8'}];
export const MIN_PLAYERS = 2;
const KICK = [[.25, .03], [.45, .06], [.9, .1]];
const r2 = v => Math.round(v * 100) / 100;

export const vsOn = S => !!S.vs;
export function vsStages() {return ['champion', 'knight', 'seraph', 'sovereign', 'vharaxis', 'colossus'].filter(id => platsOf(id).length)}

// ---- starting a match ----
// cfg: {players:[{ch,team,cpu,owner,name}], stocks, ff, timeLimit (s, 0 = none), stage}. S is a fresh newState (phase 'select').
// Returns the heroes in order. Throws on a setup the rules refuse: the caller shows the message (no silent repair).
export function startVersus(S, cfg) {
  const P = cfg.players || [];
  if (P.length < MIN_PLAYERS || P.length > MAX_VS) throw new Error('team versus needs 2 to ' + MAX_VS + ' players, got ' + P.length);
  for (const p of P) if (p.team !== 0 && p.team !== 1) throw new Error('team versus: a player has no team (0 RED or 1 BLUE)');
  if (!P.some(p => p.team === 0) || !P.some(p => p.team === 1)) throw new Error('team versus needs at least one player on each team');
  const stage = cfg.stage || 'champion';
  if (!platsOf(stage).length && stage !== 'flat') throw new Error('team versus: unknown stage ' + stage);
  const stocks = Math.max(1, Math.min(VS.stocksMax, cfg.stocks | 0 || VS.stocks));
  S.vs = {stage, half: VS.half, bx: VS.blastX, bt: VS.blastTop, bb: VS.blastBot, stocks0: stocks, ff: !!cfg.ff, tl: Math.max(0, +cfg.timeLimit || 0), t: 0,
    winner: null, over: false, ko: []};
  S.boss.state = 'idle'; S.boss.rise = S.boss.rest;   // the idle boss stands where it always would: the moves that aim at its head (head(S).y > 8) are read by vsHurt as 'homing'
  S.mobs = []; S.projs = []; S.zones = []; S.sums = []; S.timers = []; S.done = []; S.team = 0; S.meter = 0; S.surge = 0;
  const hs = P.map(p => {
    const h = p.hero || addHero(S, {owner: p.owner || 'local', ch: p.ch, cpu: !!p.cpu, name: p.name || ''});   // p.hero: a hero already in the room (online), adopted
    if (!h) throw new Error('team versus: could not add a hero (full?)');
    h.team = p.team; return h});
  const per = [0, 0];
  hs.forEach(h => {
    const k = per[h.team]++, n = hs.filter(o => o.team === h.team).length, side = h.team ? 1 : -1;
    Object.assign(h, {x: side * (3 + (k - (n - 1) / 2 + (n - 1) / 2) * 2.4 / 1) * (n > 1 ? 1 : 1.3), y: 0, vx: 0, vy: 0, face: -side, ground: true, jumps: 0, act: null, hp: h.maxHp, down: false, inv: VS.startInv,
      pct: 0, stocks, kos: 0, falls: 0, dealt: 0, taken: 0, gone: false, goneT: 0, out: false, spawnT: 0, lastHit: null});
    h.x = side * (2.4 + k * 2.2);
  });
  S.fx.length = 0;
  S.phase = 'play'; S.win = null; S.elapsed = 0;
  fx(S, 'w', 'TEAM VERSUS', stocks + ' stocks each');
  return hs;
}

// ---- leaving a match: the room goes back to the boss select with its human heroes (the CPUs go home) ----
export function endVersus(S) {
  if (!S.vs) return;
  for (const h of S.heroes.filter(h => h.cpu)) {S.heroes.splice(S.heroes.indexOf(h), 1)}
  S.vs = null; S.phase = 'select'; S.win = null; S.projs = []; S.zones = []; S.sums = []; S.timers = [];
  for (const h of S.heroes) Object.assign(h, {hp: h.maxHp, down: false, act: null, sup: null, bf: {}, pull: 0, held: 0, fling: 0, gone: false, out: false, spawnT: 0, vx: 0, vy: 0, y: 0, x: 0, ground: true, jumps: 0, inv: 1, hurtT: 0, pct: 0});
}

// ---- the room server's version of a setup message from a room's host (untrusted input, every field checked) ----
// msg: {players:[{id}|{cpu:true,ch}],teams:{id:0|1},stocks,ff,tl,stage}; every human already in the room plays. Throws with the reason on a bad setup.
export function roomVersus(S, msg) {
  const humans = S.heroes.filter(h => !h.cpu), P = [];
  const teamOf = i => { const t = msg.teams && msg.teams[humans[i].id]; return t === 1 ? 1 : t === 0 ? 0 : i % 2; };
  humans.forEach((h, i) => P.push({hero: h, team: teamOf(i)}));
  const cpus = Array.isArray(msg.cpus) ? msg.cpus.slice(0, MAX_VS) : [];
  for (const c of cpus) {
    if (!c || (c.team !== 0 && c.team !== 1) || !Number.isInteger(c.ch) || c.ch < 0 || c.ch >= ROSTER.length) throw new Error('bad CPU entry');
    if (P.length >= MAX_VS) throw new Error('more than ' + MAX_VS + ' players');
    P.push({ch: c.ch, team: c.team, cpu: true, owner: 'cpu', name: 'CPU ' + ROSTER[c.ch].n});
  }
  if (S.vs) endVersus(S);
  S.heroes = S.heroes.filter(h => !h.cpu);
  const hs = P.filter(p => p.hero);
  const out = startVersus(S, {players: P.map(p => p.hero ? {hero: p.hero, team: p.team} : p), stocks: msg.stocks, ff: !!msg.ff, timeLimit: [0, 120, 180, 300].includes(msg.tl | 0) ? msg.tl | 0 : 0, stage: typeof msg.stage === 'string' ? msg.stage : 'champion'});
  return out;
}

// ---- the hit ----
const alive = (S, h, t) => t !== h && !t.gone && !t.out && (S.vs.ff || t.team !== h.team);

// A move of hero h that used to hurt the boss now hurts the foe it reaches. o is the move's own options ({x,y} where it lands, w its weight, big, el, st, dot).
export function vsHurt(S, h, d, o = {}) {
  const V = S.vs;
  if (!h || S.phase !== 'play' || V.over) return 0;
  const wide = !!h.sup || (o.y != null && o.y > 8);   // a super, or a move that used to aim at the boss's head: it homes on the nearest foe
  const ox = o.x != null ? o.x : h.x + (h.face || 1) * .8, oy = o.y != null ? o.y : h.y + 1.3;
  let best = null, bd = 1e9;
  for (const t of S.heroes) {
    if (!alive(S, h, t)) continue;
    const dx = Math.abs(t.x - (wide ? h.x : ox)), dy = Math.abs(t.y + 1.2 - (wide ? h.y + 1.2 : oy));
    if (wide ? dx > 14 : (dx > 1.9 || dy > 3)) continue;
    const dist = dx + dy * .5; if (dist < bd) {bd = dist; best = t}
  }
  if (!best) return 0;
  return strike(S, h, best, d, o, Math.sign(best.x - h.x) || h.face || 1);
}

// A hero's projectile moves straight and hits the first foe it touches; true when it is finished (hit or out of range).
export function vsProj(S, p, dt) {
  const V = S.vs, h = S.heroes.find(o => o.id === p.owner);
  p.l -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
  if (h) for (const t of S.heroes) {
    if (!alive(S, h, t)) continue;
    if (Math.abs(t.x - p.x) < .8 && Math.abs(t.y + 1.2 - p.y) < 1.3) {
      strike(S, h, t, p.dmg, {x: p.x, y: p.y, el: p.el, st: p.st, big: p.big, w: p.w, col: p.col}, Math.sign(p.vx) || 1);
      return true;
    }
  }
  if (p.l <= 0 || Math.abs(p.x) > V.bx + 4 || p.y < V.bb - 4 || p.y > V.bt + 6) return true;
  return false;
}

// a hero's shot in a versus match: straight along the facing, with a gentle lean toward the nearest foe ahead; 14 units of range
export function vsShoot(S, h, dmg, o = {}) {
  const f = h.face || 1, sx = h.x + f * .5, sy = h.y + 1.7, sp = o.sp || 32;
  let vy = 0;
  let tgt = null, bd = 1e9;
  for (const t of S.heroes) if (alive(S, h, t) && (t.x - h.x) * f > 0 && Math.abs(t.x - h.x) < 14) {const d = Math.abs(t.x - h.x); if (d < bd) {bd = d; tgt = t}}
  if (tgt) vy = Math.max(-.35, Math.min(.35, (tgt.y + 1.2 - sy) / Math.max(1, bd))) * sp;
  S.projs.push({k: o.k || 'orb', team: 'hero', x: sx, y: sy, z: 0, vx: f * sp, vy, vz: 0, l: 14 / sp, owner: h.id, dmg, col: o.col || ROSTER[h.ch].col, el: o.el, fe: o.el || ROSTER[h.ch].el,
    st: o.st, big: o.big, w: o.w, on: o.on, s: o.s || 1});
}

// the launch a hit gives a foe at this percent: {speed, vx, vy, stun}. Pure, so the tests (and the AI) read the same curve.
export function launch(pct, weight, dir) {
  const wi = Math.max(0, Math.min(2, weight | 0)), sp = VS.kbBase + VS.kbScale * pct * VS.wt[wi];
  return {speed: sp, vx: dir * sp * Math.cos(VS.ang[wi]), vy: sp * Math.sin(VS.ang[wi]), stun: Math.min(VS.stunMax, VS.stunBase + sp * VS.stunPer)};
}

function strike(S, h, t, d, o, dir) {
  const V = S.vs;
  if (t.sup || t.inv > 0 || t.bf.stealth > 0 || t.bf.blink > 0 || t.bf.inv > 0 || t.bf.shield > 0) {   // super armour, spawn grace, the guard buffs: the hit is turned away
    fx(S, 'b', t.x, t.y + 1.3, 0, t.bf.inv > 0 ? '#e2e8f0' : '#ffd23f', 8, 5, .3, 'block'); fx(S, 's', 'shield');
    if (t.inv <= 0 && !t.sup) fx(S, 'tx', 'BLOCKED', t.x, t.y + 2.6, 0, '#93c5fd', 16);
    return 0;
  }
  let m = dmgMul(h) * (h.bf.dmg > 0 ? 1.3 : 1) * (h.bf.rush > 0 ? 1.5 : 1) * (h.bf.ramp > 0 ? 1.5 : 1);
  if (h.nextX2) {m *= 2; h.nextX2 = 0}
  const wi = o.w != null ? o.w : o.big ? 2 : 1;
  const pg = Math.min(VS.pctCap, Math.max(.5, d * m * VS.pctPer));
  t.pct = Math.round((t.pct + pg) * 10) / 10; h.dealt = Math.round((h.dealt + pg) * 10) / 10; t.taken = Math.round((t.taken + pg) * 10) / 10;
  t.lastHit = {id: h.id, t: V.t};
  if (!o.dot) {
    const L = launch(t.pct, wi, dir);
    t.vx = L.vx; t.vy = L.vy; t.ground = false; t.y = Math.max(t.y, t.y > .05 ? t.y : .06); t.fling = L.stun * .6; t.hurtT = L.stun; t.act = null; t.buf = null;
    t.jumps = Math.min(t.jumps, 1);   // a hit gives a jump back, so a recovery is possible
    fx(S, 'k', KICK[wi][0], KICK[wi][1], wi); fx(S, 's', wi === 2 ? 'impact_heavy' : wi === 1 ? 'impact_med' : 'hit_' + (o.el || ROSTER[h.ch].el));
  }
  if (!(S.t - (t.voT ?? -9) < .9)) {t.voT = S.t; fx(S, 'vo', t.id, 'hurt')}
  const x = o.x != null ? o.x : t.x, y = o.y != null ? o.y : t.y + 1.3;
  fx(S, 'b', x, y, -.6, o.col || ROSTER[h.ch].col, wi === 2 ? 26 : wi === 1 ? 15 : 9, wi === 2 ? 10 : wi === 1 ? 8 : 6, .5, (o.el || ROSTER[h.ch].el) + (wi === 2 ? '.big' : '.hit'));
  fx(S, 'b', t.x, t.y + 1.3, 0, '#ffffff', wi === 2 ? 34 : 14, wi === 2 ? 16 : 9, .22, 'phys.big');
  fx(S, 'tx', Math.round(t.pct) + '%', t.x + (Math.random() - .5) * .6, t.y + 2.9, -.5, pctColor(t.pct), wi === 2 ? 24 : 18);
  if (o.st && o.st[0] === 'burn') fx(S, 'b', t.x, t.y + 1, 0, '#ff7a1a', 6, 3, .4, 'fire.hit');
  return pg;
}

// the percent's colour: white at 0 heating through yellow and orange to deep red (the HUD and the number above a hit use it)
export function pctColor(p) {
  const u = Math.max(0, Math.min(1, p / 180)), stops = [[255, 255, 255], [255, 224, 102], [255, 138, 40], [255, 59, 59], [150, 20, 40]];
  const f = u * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(f)), k = f - i, a = stops[i], b = stops[i + 1];
  const c = a.map((v, j) => Math.round(v + (b[j] - v) * k));
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
}

// ---- per step: drag, blast zones, respawns, the win condition ----
// the moves were written against a boss: effects drawn on the boss's plane (far behind the fighters) or worded for a boss are dropped, so a freeze or a
// thunder strike does not flash the whole screen white or announce 'free hits' on nobody. What hurts a foe is drawn at the foe by strike().
const BOSSWORD = /boss|free hits|its laser|stagger/i;
function scrub(S) {
  for (let i = S.fx.length - 1; i >= 0; i--) {const e = S.fx[i];
    if ((e[0] === 'b' && Math.abs(e[3]) > 4) || (e[0] === 'z' && Math.abs(e[6]) > 4) || (e[0] === 'w' && BOSSWORD.test(e[2] || '')) || (e[0] === 'f' && S.vs.t < .1)) S.fx.splice(i, 1);}
}

export function vsTick(S, dt, wdt = dt) {
  const V = S.vs;
  if (V.over) return;
  V.t += dt;
  scrub(S);
  S.boss.fz = {}; S.boss.marks = 0; S.boss.corrode = 0;   // statuses the moves put on the (absent) boss would draw their effect around it
  for (const h of S.heroes) {
    if (h.out) continue;
    if (h.gone) {h.goneT -= dt; if (h.goneT <= 0) respawn(S, h); continue}
    if (h.spawnT > 0) {h.spawnT -= dt; if (h.act && h.spawnT > .4 + 0 && h.spawnT < VS.padTime - .5) h.spawnT = 0}
    if (h.fling > 0 && !h.sup) h.vx *= Math.exp(-(h.ground ? VS.drag * 4 : VS.drag) * wdt);   // UC-SBF26 1: knockback is world motion, so its drag runs on the world clock
    if (Math.abs(h.x) > V.bx || h.y > V.bt || h.y < V.bb) ringOut(S, h);
  }
  const alive = [0, 1].map(t => S.heroes.filter(h => h.team === t && !h.out).length);
  if (alive[0] === 0 || alive[1] === 0) finish(S, alive[0] ? 0 : alive[1] ? 1 : -1);
  else if (V.tl > 0 && V.t >= V.tl) {
    const st = [0, 1].map(t => S.heroes.filter(h => h.team === t).reduce((a, h) => a + h.stocks, 0)), dd = [0, 1].map(t => S.heroes.filter(h => h.team === t).reduce((a, h) => a + h.dealt, 0));
    finish(S, st[0] !== st[1] ? (st[0] > st[1] ? 0 : 1) : Math.abs(dd[0] - dd[1]) > .05 ? (dd[0] > dd[1] ? 0 : 1) : -1, true);
  }
}

function ringOut(S, h) {
  const V = S.vs, cx = Math.max(-V.half - 4, Math.min(V.half + 4, h.x)), cy = Math.max(V.bb + 6, Math.min(V.bt - 4, h.y)), col = TEAMS[h.team].col;
  h.stocks--; h.falls++;
  const k = h.lastHit && V.t - h.lastHit.t <= VS.killWindow ? S.heroes.find(o => o.id === h.lastHit.id) : null;
  if (k && k !== h) k.kos++;
  V.ko.push({t: r2(V.t), id: h.id, by: k && k !== h ? k.id : null, pct: Math.round(h.pct)});
  fx(S, 'b', cx, cy, 0, col, 70, 16, 1.1, 'phys.big'); fx(S, 'b', cx, cy, 0, '#ffffff', 40, 22, .5, 'phys.big'); fx(S, 'r', cx, col, 7, .7);
  fx(S, 'tx', 'K.O.', cx, cy, 0, '#ffffff', 30); fx(S, 'k', 1.3, .12); fx(S, 'f', .1); fx(S, 's', 'down'); fx(S, 'vo', h.id, 'down');
  Object.assign(h, {gone: true, goneT: VS.respawnDelay, vx: 0, vy: 0, act: null, buf: null, fling: 0, hurtT: 0, pct: 0, sup: null});
  h.bf = {};
  if (h.stocks <= 0) {h.out = true; fx(S, 'w', h.name + ' is out', TEAMS[h.team].n + ' team')}
}

function respawn(S, h) {
  const V = S.vs, slot = S.heroes.filter(o => o.team === h.team).indexOf(h), n = S.heroes.filter(o => o.team === h.team).length;
  Object.assign(h, {gone: false, x: (h.team ? 1 : -1) * (1.5 + slot * 2.2) * (n > 1 ? 1 : 1.3), y: VS.padY, vx: 0, vy: 0, ground: false, jumps: 0, spawnT: VS.padTime, inv: VS.padInv, pct: 0, fling: 0, lastHit: null, comboGap: 9});
  h.cd = [0, 0, 0].map((_, i) => Math.min(h.cd[i], h.cdm ? h.cdm[i] : 9)); h.face = h.team ? -1 : 1;
  fx(S, 'b', h.x, h.y, 0, TEAMS[h.team].col, 24, 7, .6, 'light.cast'); fx(S, 's', 'revive');
}

function finish(S, winner, byTime) {
  const V = S.vs;
  V.over = true; V.winner = winner; S.phase = 'end'; S.win = winner >= 0; V.byTime = !!byTime;
  fx(S, 'w', winner >= 0 ? TEAMS[winner].n + ' TEAM WINS' : 'DRAW', byTime ? 'time ran out: most stocks wins' : 'last team standing'); fx(S, 's', winner >= 0 ? 'victory' : 'defeat');
}

// ---- the results screen: per player KOs / falls / damage dealt, and what the match is worth ----
export function vsResults(S) {
  const V = S.vs;
  return S.heroes.map(h => ({id: h.id, name: h.name, ch: h.ch, team: h.team, cpu: !!h.cpu, kos: h.kos, falls: h.falls, dealt: Math.round(h.dealt), taken: Math.round(h.taken), stocks: h.stocks, won: V.winner === h.team}));
}
// XP through progress.fightXp (a versus match has no boss: stars 1, the match length, KOs count as team play) and coins: a flat part by result plus per KO
export function vsAward(row, seconds) {
  return {xp: fightXp({win: row.won, stars: 1, seconds: Math.max(0, seconds || 0), team: row.kos}), coins: (row.won ? VS.coinWin : VS.coinLoss) + row.kos * VS.coinPerKo};
}

// ---- the snapshot part (online guests and the local view read it) ----
export function vsSnap(S) {
  const V = S.vs;
  return {st: V.stage, hf: V.half, bx: V.bx, bt: V.bt, bb: V.bb, s0: V.stocks0, ff: V.ff ? 1 : 0, tl: V.tl, t: r2(V.t), w: V.winner, ov: V.over ? 1 : 0, bt2: V.byTime ? 1 : 0,
    h: S.heroes.map(h => [h.id, h.team, r2(h.pct), h.stocks, h.kos, h.falls, Math.round(h.dealt), h.gone ? 1 : 0, r2(h.spawnT > 0 ? h.spawnT : 0), h.out ? 1 : 0]),
    pads: S.heroes.filter(h => h.spawnT > 0 && !h.gone).map(h => [r2(h.x), r2(h.y)])};
}

// ---- the CPU fighter (a simple but decent one): approach, combo, kill with a heavy at high percent, recover to the stage, stay off the blast zones ----
export function vsCpu(S, h, dt, A, I) {
  const V = S.vs, r = ROSTER[h.ch];
  if (h.gone || h.out || h.down || h.sup || S.phase !== 'play') return I;
  for (const k of ['a', 'j', 'cc', 's', 'dr']) A[k] = (A[k] || 0) - dt;
  const edge = V.half - .6;
  // 1. off the stage: get back (steer to the ledge, double jump while falling, never during hit-stun)
  if (h.y < -.3 || Math.abs(h.x) > V.half) {
    const tx = Math.sign(h.x || 1) * (V.half - 3.5);
    I.l = h.x > tx + .4; I.r = h.x < tx - .4;
    if (!(h.fling > 0) && h.vy < 1 && h.jumps < 2 && A.j <= 0 && (h.y < -.8 || Math.abs(h.x) > V.half + 1)) {A.pc.u++; A.j = .4}
    if (h.y < -4 && h.jumps >= 2 && A.s <= 0) {for (let s = 0; s < 3; s++) if (h.cd[s] <= 0 && h.mana >= manaCost(h, s)) {A.pc['s' + s]++; A.s = 1; break}}
    return I;
  }
  // 2. the nearest foe
  let foe = null, bd = 1e9;
  for (const t of S.heroes) {if (!alive(S, h, t)) continue; const d = Math.abs(t.x - h.x) + Math.abs(t.y - h.y) * .8; if (d < bd) {bd = d; foe = t}}
  if (h.spawnT > 0 || !foe) {const tx = h.x * .6; I.l = h.x > tx + .8; I.r = h.x < tx - .8; return I}
  const dx = foe.x - h.x, ad = Math.abs(dx), dirTo = Math.sign(dx) || 1, reach = r.melee ? 1.9 : 7, want = r.melee ? 1.2 : 4.5;
  // 3. move: melee close in, ranged keep a distance; never walk off the ledge to chase
  let go = 0;
  if (r.melee) go = ad > want ? dirTo : 0; else go = ad > 7 ? dirTo : ad < 3 ? -dirTo : 0;
  if (ad < .6 && (h.face || 1) !== dirTo) go = dirTo;   // turn to face a foe standing on top of us
  if (go && Math.abs(h.x + go * 1) > edge && Math.abs(foe.x) < edge + 2) go = 0;
  I.l = go < 0; I.r = go > 0;
  if (!go && (h.face || 1) !== dirTo && ad < reach + 2) {I.l = dirTo < 0; I.r = dirTo > 0}
  // 4. the vertical game: jump to a foe above, drop to one below
  if (foe.y > h.y + 1.4 && ad < 3 && h.jumps < 2 && A.j <= 0 && (h.ground || h.vy < 0)) {A.pc.u++; A.j = .5}
  if (foe.y < h.y - 1.4 && ad < 2.5 && h.ground && h.y > .05 && A.dr <= 0) {A.pc.d++; A.dr = .6}
  // 5. fight: a light chain that cancels into medium then heavy, a heavy to finish a foe at high percent, specials on cooldown
  const faced = (h.face || 1) === dirTo, near = ad < reach && Math.abs(foe.y - h.y) < 2.4 && faced;
  if (h.act && h.act.k === 'atk' && h.act.con && (h.act.w ?? 0) < 2 && A.cc <= 0 && Math.random() < .7) {A.pc[(h.act.w ?? 0) === 0 ? 'm' : 'hv']++; A.cc = .22}
  A.a -= 0;
  if (near && A.a <= 0) {
    A.a = .15;
    if (foe.pct > 85 && Math.random() < .4) A.pc.hv++; else if (Math.random() < .22) A.pc.m++; else I.a = 1;
  } else if (near) I.a = 1;
  if (A.s <= 0 && ad < (r.melee ? 5 : 11)) {
    for (let s = 0; s < 3; s++) {
      if (h.cd[s] > 0 || h.mana < manaCost(h, s)) continue;
      const p = s === 2 ? (foe.pct > 60 ? .5 : .08) : .3;
      if (Math.random() < p) {A.pc['s' + s]++; A.s = .6; break}
    }
  }
  return I;
}
