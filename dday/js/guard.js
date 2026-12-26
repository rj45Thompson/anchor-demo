// The guard ship: we wait above the cloud, the bombers we look after fly under it. A call comes, we drop out of the cloud beside the ship under attack and shoot the fighters off her.
// No DOM, no three.js: main.js draws this, tests/guard.mjs flies it. Positions are in our own ship's frame, as in rules.js, so it is the formation that moves, not us.
import {newBattle, poseSquad, makeRandom, clockOf, clamp, ENEMY, BURST, HIT_P, NEAR} from './rules.js';

// every name here is invented
export const SHIPS = ['Daisy', 'Peggy', 'Ruby', 'Old Goose', 'Betty Lou', 'Lucky Penny', 'Dottie', 'Sunny'];
// seconds of each part of an attack; the fight lasts at most the attack's own `len`
export const PART = {calm: 2, call: 3, drop: 4.2, end: 3.6, climb: 3.4};
// ships: how many are attacked at once (one on each side of us). n: fighters on each. y: how high over her they come in: above 0 the top turret has them, well below it the ball.
// more: another group that joins `after` seconds in, from far behind where he is seen coming. over: what lies under the fight.
// safe: until then she can be all but lost, not lost: the first one is there to be saved.
// hp: what a fighter stands, times his kind's. bite: what a burst that lands takes off her 100.
export const ATTACKS = [
  {ships: 1, kind: 'bf109', n: 3, y: 12, hp: 2.04, bite: 1.9, len: 30, turn: 1, safe: 24},
  {ships: 1, kind: 'fw190', n: 3, y: -24, hp: 1.56, bite: 1.2, len: 32, turn: 1},
  {ships: 2, kind: 'bf109', n: 2, y: 12, hp: 1.80, bite: 1.4, len: 34, turn: 1},
  {ships: 1, kind: 'fw190', n: 4, y: 14, hp: 1.80, bite: 1.2, len: 34, turn: 2},
  {ships: 2, kind: 'fw190', n: 2, y: -24, hp: 1.80, bite: 1.48, len: 36, turn: 1},
  {ships: 2, kind: 'bf109', n: 3, y: 14, hp: 1.92, bite: 1.12, len: 40, turn: 2, more: {after: 9, kind: 'fw190', n: 1}, over: 'city'},
];
// the fall out of the cloud is seen from beside the ship in trouble: from FILM[0] to FILM[1] seconds into the drop. Two gunners (g.film false) stay in their turrets and go through the white.
export const FILM = [0.75, 3.5], CEIL = 52;
export const filmed = (b) => !!b.guard && b.phase === 'run' && b.guard.film !== false && b.guard.stage === 'drop' && b.guard.t >= FILM[0] && b.guard.t < FILM[1];
const dropLen = (g) => (g.film === false ? 2.6 : PART.drop);
// where we are in that picture, in our own frame (we end at 0, 0, 0): steep out of the cloud, from behind and the far side, then level beside her
export function falling(b) {
  const g = b.guard, u = clamp((g.t - FILM[0]) / (FILM[1] - FILM[0]), 0, 1), k = (1 - smooth(u * 0.94 + 0.03)), a = b.squad.ships[g.targets[0]]?.pos || [76 * g.side, 0, 0];
  return {u, p: [-24 * g.side * k, 88 * k, 44 * k], pitch: -0.55 * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.12)), roll: -g.side * 0.42 * Math.sin(Math.PI * u), her: a};
}
export const HURT_AT = 68, BURN_AT = 36;   // her health when she starts to smoke, and to burn
export const G = {under: -720, speed: 118, fireFrom: 320, fireTo: 45, burn: 1.2, warn: 2.4, bite: 1.5, turnAfter: 7, help: 2.4, helpP: 0.3, ease: 3, easeBite: 0.16, easeHp: 0.13, again: 35, mend: 30, hold: 2.8};
// where the ships fly round us once we are beside them: the first two are the ones attacked, x times the side she is on. They are close, and a little over the gunsight (or under
// the ball): lower, the gun itself stood in front of them
const HER = {top: 21, ball: -24};
const SLOTS = [[76, 0, -12], [-84, 0, -22], [255, 30, 80], [340, -38, -70], [420, 34, 50], [275, -56, 190], [205, 52, 210], [470, -8, -160]];

const len3 = (v) => Math.hypot(v[0], v[1], v[2]);
const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
const alive = (s) => s.state !== 'falling' && s.state !== 'gone';
const say = (ev, who, text) => ev.push({type: 'say', who, text});
const sideOf = (s) => clockOf([s.x, 0, s.z]);

export function newGuard(seed = 1944) {
  NEAR.k = 1.8; const b = newBattle(seed); b.wave = 99; b.squad.plan = [];
  b.squad.ships = SHIPS.map((name, id) => ({kind: 'b17', id, name, escort: false, x: 0, y: G.under, z: 0, ph: id * 1.7, pos: [0, G.under, 0], off: [0, 0, 0], roll: 0, state: 'ok', t: 0, by: null, fate: null, ff: 0, ffT: 99, ffSaid: 0, chutes: 0, out: 0, hp: 100, slot: id, wave: 0, helps: false, gunT: id * 0.3}));
  b.guard = {ease: 0, hits0: 0, n: 0, stage: 'calm', t: -1.5, side: -1, up: 0, targets: [], fightT: 0, turned: 0, saved: 0, rnd: makeRandom(seed + 77)};
  place(b); return b;
}
// how well it is going: a ship lost by somebody who does hit things makes the next attack softer, all saved makes it harder again. Hands in the lap get no help.
function learn(b) {
  const g = b.guard, lost = g.targets.some((id) => !alive(b.squad.ships[id])), low = g.targets.some((id) => b.squad.ships[id].hp < 30);
  if (b.hits > g.hits0 + 5 && lost) g.ease = Math.min(G.ease, g.ease + 2); else if (b.hits > g.hits0 + 5 && low) g.ease = Math.min(G.ease, g.ease + 1); else if (!lost && !low) g.ease = Math.max(0, g.ease - 1);
  g.hits0 = b.hits;
}
// the clock on the dials: how long until the target, about
export function eta(b) { const g = b.guard; if (b.phase !== 'run') return 0; const gone = {calm: 0, call: 2.5, drop: 5.5, fight: 8, end: 28, climb: 32}[g.stage] + Math.max(0, Math.min(g.t, g.stage === 'fight' ? 20 : 4)); return Math.max(1, (ATTACKS.length - g.n) * 36 - gone); }
const gunFor = (a) => (a.y < -20 ? 'ball' : 'top');
export const home = (b) => b.squad.ships.filter(alive).length;
export const attackOf = (b) => ATTACKS[Math.min(b.guard.n, ATTACKS.length - 1)];
// how thick the cloud is round us, 0 to 1: whole in the middle of the drop and of the climb
export function white(b) {
  const g = b.guard;
  if (g.stage === 'drop' && g.film !== false) return g.t < FILM[0] ? smooth(g.t / 0.7) : 1 - smooth((g.t - FILM[0]) / 0.4);
  if (g.stage === 'drop') return smooth(g.t / 0.7) * (1 - smooth((g.t - 1.75) / 0.85));
  if (g.stage === 'climb') return smooth((g.t - 0.9) / 0.9) * (1 - smooth((g.t - 2.5) / 0.9));
  return 0;
}
export const beside = (b) => ['fight', 'end'].includes(b.guard.stage) || (b.guard.stage === 'drop' && b.guard.t > (b.guard.film === false ? 1.2 : FILM[0])) || (b.guard.stage === 'climb' && b.guard.t < 1.8);

// the formation in our frame: far under us while we wait, beside us in the fight. It changes places only in the white.
function place(b) {
  const g = b.guard, k = g.stage === 'drop' ? (g.film === false ? smooth(g.t / 2.35) : g.t >= FILM[0] ? 1 : 0) : g.stage === 'climb' ? 1 - smooth((g.t - 0.3) / (PART.climb - 0.6)) : ['fight', 'end'].includes(g.stage) ? 1 : 0;
  g.up = k;
  for (const s of b.squad.ships) { const q = SLOTS[s.slot]; s.x = q[0] * g.side; s.y = q[1] + (s.slot < g.targets.length ? HER[gunFor(attackOf(b))] : 0) + G.under * (1 - k); s.z = q[2]; }
}

function choose(b) {
  const g = b.guard, a = attackOf(b), live = b.squad.ships.filter(alive);
  // first whoever has not been attacked yet; then anybody but the ones of the last attack, the least hurt rather than the most. (Longest ago first made it Daisy every time: she was lost in nine raids of ten.)
  const order = live.map((s) => [s, s.was === undefined ? -900 + g.rnd() : (s.was === g.n - 1 ? 300 : 0) - s.hp * 2 + g.rnd() * 60]).sort((x, y) => x[1] - y[1]).map((x) => x[0]);
  g.targets = g.n === 0 ? [0] : order.slice(0, a.ships).map((s) => s.id); g.side = g.n === 0 ? -1 : -g.side;
  const rest = b.squad.ships.filter((s) => !g.targets.includes(s.id));
  g.targets.forEach((id, i) => { b.squad.ships[id].slot = i; b.squad.ships[id].was = g.n; });
  rest.forEach((s, i) => { s.slot = g.targets.length + i; });
  for (const s of b.squad.ships) if (alive(s)) { s.off = [0, 0, 0]; s.roll = 0; }
  g.fightT = 0; g.turned = 0; g.got = 0; g.count = 0; g.more = false;
}
function launch(b, {kind, n} = attackOf(b), from = 230) {
  const g = b.guard, a = attackOf(b), r = g.rnd;
  g.targets.forEach((id) => { const s = b.squad.ships[id]; if (!alive(s)) return; const out = Math.sign(s.x) || 1;
    for (let i = 0; i < n; i++) {
      const hp = Math.max(3, Math.round(ENEMY.hp[kind] * a.hp * (1 - G.easeHp * g.ease)));
      // already at her when the cloud opens: the first is firing, the others are behind him
      const at = [out * (20 + r() * 50) * (i % 2 ? 1 : -0.5), a.y + (r() - 0.5) * 16, from + i * 130];
      const e = {id: b.nextId++, kind, hp, hp0: hp, home: id, prey: id, at, p: at.map((c, k) => s.pos[k] + c), v: [0, 0, -G.speed], nose: [0, 0, -1], state: 'run', leg: 'in', t: 0, passes: 1, aim: aimAt(r, a), side: i % 2 ? 1 : -1, firing: false, ph: r() * 7, bite: a.bite * (1 - G.easeBite * g.ease), y: a.y};
      b.enemies.push(e); g.count++;
    } });
}
const aimAt = (r, a) => [(r() - 0.5) * 24, clamp(a.y, -14, 10) + (r() - 0.5) * 9, 56 + r() * 22];

function stepFighter(b, e, dt, ev) {
  const g = b.guard, r = g.rnd, us = e.prey === null, s = us ? null : b.squad.ships[e.prey], to = us ? [0, 0, 0] : s.pos;
  e.t += dt; e.firing = false;
  if (e.leave) { for (let k = 0; k < 3; k++) e.v[k] += (e.leave[k] - e.v[k]) * Math.min(1, 1.2 * dt); }
  else if (e.leg === 'in') {
    const w = to.map((c, k) => c + e.aim[k] - e.p[k]), l = len3(w) || 1, d = len3(to.map((c, k) => c - e.p[k]));
    const sp = us ? G.speed * 1.1 : G.speed * clamp(l / 110, 0.12, 1.7);   // he hangs behind her and pours it in: that is when he can be hit
    for (let k = 0; k < 3; k++) e.v[k] += (w[k] / l * sp - e.v[k]) * Math.min(1, 2.1 * dt);
    e.v[0] += Math.sin(e.t * 1.7 + e.ph) * 16 * dt; e.v[1] += Math.cos(e.t * 1.4 + e.ph) * 12 * dt;
    // straight at her, and not at us before the warning has been heard
    const on = (w[0] * e.v[0] + w[1] * e.v[1] + w[2] * e.v[2]) / l / (len3(e.v) || 1);
    if (d < G.fireFrom && d > G.fireTo && (us ? on > 0.93 : e.p[2] - s.pos[2] > 25 && Math.hypot(e.p[0] - s.pos[0], e.p[1] - s.pos[1]) < (e.p[2] - s.pos[2]) * 0.6) && (!us || (e.warn -= dt) <= 0)) {
      e.firing = true; e.burst = (e.burst || 0) - dt;
      if (e.burst <= 0) { e.burst += BURST; if (b.hitRnd() < HIT_P) {
        const much = (g.stage === 'drop' ? 0 : us ? G.bite : e.bite) * (0.6 + b.hitRnd() * 0.8);
        if (us) { b.damage += much; ev.push({type: 'hit'}); }
        else if (alive(s)) { s.hp -= much; ev.push({type: 'shiphit', id: s.id, p: [s.pos[0] + (b.hitRnd() - 0.5) * 16, s.pos[1] + 1, s.pos[2] + (b.hitRnd() - 0.5) * 14]}); }
      } }
    } else if (us) e.warn -= dt;
    if (!us && l < 60) e.held = (e.held || 0) + dt;   // a few seconds of it, then over her and round again
    if (us ? l < 62 || (l < 130 && on < 0.2) : e.held > G.hold) { e.leg = 'out'; e.t = 0; e.held = 0; if (us) { e.prey = e.home; } }
  } else {
    // over (or under) her and off to one side, then the throttle back until she is ahead of him again
    const q = b.squad.ships[e.home], up = e.y < -20 ? -1 : 1, v = e.t < 1.3 ? [e.side * 62, 34 * up, -66] : [e.side * (e.t < 3 ? 22 : -14), -7 * up, 150];
    for (let k = 0; k < 3; k++) e.v[k] += (v[k] - e.v[k]) * Math.min(1, 2 * dt);
    if (e.t > 1.3 && e.p[2] - q.pos[2] > 215 + 45 * (e.id % 3)) {
      e.leg = 'in'; e.t = 0; e.side = -e.side; e.aim = aimAt(r, e);
      // now and then, once we have made ourselves felt, one of them comes for us: said first, and he does not fire until it has been said
      if (g.stage === 'fight' && g.turned < attackOf(b).turn && !b.enemies.some((x) => x.prey === null && x.state === 'run') && (g.got > 0 || g.fightT > G.turnAfter)) {
        g.turned++; e.prey = null; e.warn = G.warn; e.aim = [(r() - 0.5) * 24, (e.y < -20 ? -14 : 16), 0]; ev.push({type: 'turn', id: e.id, p: [...e.p]}); say(ev, 'WAIST', `He's turning on us! ${cap(clockOf(e.p))}!`);
      }
    }
  }
  if (!e.leave && !us && s && !alive(s)) { // she is gone: he takes another one, if there is one here, or goes home
    const next = g.targets.map((id) => b.squad.ships[id]).find(alive);
    if (next) e.prey = e.home = next.id; else e.leave = [e.side * 110, 60, 160];
  }
  for (let k = 0; k < 3; k++) e.p[k] += e.v[k] * dt;
  e.nose = [e.v[0], e.v[1], Math.min(-60, e.v[2] - 175)];   // whatever he does against us, he flies forward through the air
}
const cap = (t) => t[0].toUpperCase() + t.slice(1);

function stepShips(b, dt, ev) {
  const g = b.guard, live = b.enemies.filter((e) => e.state === 'run');
  for (const s of b.squad.ships) {
    s.ffT += dt; s.ff = Math.min(s.ff, 45); if (s.ffT > 3 && s.ff > 0) { s.ff = Math.max(0, s.ff - 8 * dt); if (!s.ff) s.ffSaid = 0; }   // our own rounds past her: they shout, she does not die of it
    if (s.state === 'gone') continue;
    s.t += dt;
    if (s.wobble > 0) { s.wobble -= dt; s.roll = Math.sin((2.6 - s.wobble) * 5.2) * 0.34 * clamp(s.wobble, 0, 1); }
    if (s.state === 'falling') {
      const side = Math.sign(s.x) || 1;
      s.off[0] += side * (3 + s.t * 1.5) * dt; s.off[1] -= (12 + s.t * 5) * dt; s.off[2] += (14 + s.t * 3) * dt; s.roll += side * (0.3 + s.t * 0.12) * dt;
      while (s.out < s.chutes && s.t >= 1.6 + s.out * 0.9) { s.out++; ev.push({type: 'chute', p: [...s.pos]}); if (s.out === 1) say(ev, 'TAIL', `Parachutes! They're getting out of ${s.name}!`); }
      if (s.t > 11 || (g.stage === 'calm' && g.t > 0)) s.state = 'gone';
      continue;
    }
    const hunted = live.some((e) => e.prey === s.id);
    if (s.state === 'fire') { if (hunted) s.hp -= G.burn * dt; else if (s.t > 4) { s.state = 'hit'; s.hp = Math.max(s.hp, BURN_AT + 2); } }
    if (g.stage === 'fight' && hunted && g.fightT < (attackOf(b).safe || 0)) s.hp = Math.max(s.hp, 8);
    if (s.hp <= 0) { s.hp = 0; s.state = 'falling'; s.t = 0; s.helps = false; s.lostIn = g.n + 1; s.chutes = 4 + Math.floor(g.rnd() * 5); ev.push({type: 'shiplost', id: s.id, name: s.name, p: [...s.pos]}); say(ev, 'PILOT', `${s.name} is going down. Damn it.`); continue; }
    if (s.hp < BURN_AT && s.state !== 'fire') { s.state = 'fire'; s.t = 0; say(ev, s.name.toUpperCase(), "We're on fire! Get them off us!"); }
    else if (s.hp < HURT_AT && s.state === 'ok') { s.state = 'hit'; s.t = 0; say(ev, s.name.toUpperCase(), `They're tearing us up! Where are you, guard ship?`); }
    // the gunners of a ship we saved, and of the one under fire, shoot along. They never take the last hit: that one is ours.
    if (g.stage === 'fight' && live.length && (s.helps || hunted) && (s.gunT -= dt) <= 0) {
      s.gunT = G.help * (0.7 + g.rnd() * 0.6);
      const e = live.reduce((x, y) => (len3(y.p.map((c, k) => c - s.pos[k])) < len3(x.p.map((c, k) => c - s.pos[k])) ? y : x));
      ev.push({type: 'assist', from: [s.pos[0], s.pos[1] + 2, s.pos[2]], to: [...e.p], id: s.id});
      if (s.helps && e.hp > 1 && g.rnd() < G.helpP) e.hp--;
    }
  }
}

export function stepGuard(b, dt) {
  const ev = [], g = b.guard;
  if (b.phase === 'won' || b.phase === 'dead') return ev;
  ev.push(...b.squad.pending.splice(0)); b.t += dt;
  if (b.phase === 'drop') { b.phaseT += dt; if (g.over) g.over += dt; stepShips(b, dt, ev); stepEnemies(b, dt, ev); if (b.phaseT >= 11) { b.phase = 'won'; ev.push({type: 'end'}); } return ev; }
  if (b.phase !== 'run') return ev;
  g.t += dt;
  const next = (stage) => { g.stage = stage; g.t = 0; };
  if (g.stage === 'calm' && g.t >= PART.calm) {
    choose(b); next('call');
    const t = g.targets.map((id) => b.squad.ships[id]);
    place(b); ev.push({type: 'call', ids: [...g.targets]});
    say(ev, 'RADIO', t.length > 1 ? `Fighters on ${t[0].name} and ${t[1].name}! Both sides!` : `Fighters on ${t[0].name}, ${t[0].x < 0 ? 'left' : 'right'} side!`);
  } else if (g.stage === 'call' && g.t >= PART.call) { next('drop'); ev.push({type: 'dive'}); }
  else if (g.stage === 'drop') {
    if (g.t > (g.film === false ? 1.2 : FILM[0]) && !g.count) { place(b); poseSquad(b.squad, 0); launch(b); }
    if (g.t >= dropLen(g)) { next('fight'); ev.push({type: 'beside'}); }
  } else if (g.stage === 'fight') {
    g.fightT += dt;
    const more = attackOf(b).more;
    if (more && !g.more && g.fightT > more.after) { g.more = true; launch(b, more, 1000); say(ev, 'TAIL', 'More of them, coming up behind!'); }
    const left = b.enemies.filter((e) => e.state === 'run' && !e.leave), hers = g.targets.map((id) => b.squad.ships[id]).filter(alive);
    if ((!left.length && (!more || g.more)) || !hers.length && !left.length || g.fightT > attackOf(b).len) {
      const all = !left.length;
      for (const e of left) e.leave = [e.side * 110, 60, 160];
      for (const s of hers) if (all || g.got >= g.count / 2) { s.helps = true; s.saves = (s.saves || 0) + 1; s.wobble = 2.6; g.saved++; ev.push({type: 'saved', id: s.id, name: s.name}); say(ev, s.name.toUpperCase(), 'You saved us! God bless you, guard ship!'); }
        else { ev.push({type: 'held', id: s.id, name: s.name}); say(ev, s.name.toUpperCase(), "They're leaving. We're still flying."); }
      next('end');
    }
    if (b.damage >= 100) { b.damage = G.again; b.repair = true; for (const e of left) e.prey = e.home; say(ev, 'PILOT', "We're shot to pieces. Back up into the cloud!"); ev.push({type: 'driven'}); leaveHer(b, ev); next('climb'); }
  } else if (g.stage === 'end' && g.t >= PART.end) {
    if (g.n === ATTACKS.length - 1) bombs(b, ev); else next('climb');   // the last one is over the target: we stay beside them and see it
  }
  else if (g.stage === 'climb' && g.t >= PART.climb) {
    b.enemies = b.enemies.filter((e) => e.state === 'down'); learn(b); g.n++; b.damage = Math.max(0, b.damage - G.mend);
    for (const s of b.squad.ships) if (alive(s) && s.state !== 'ok') { s.hp = Math.min(100, s.hp + 12); if (s.hp > HURT_AT) s.state = 'ok'; }
    next('calm'); g.count = 0;
    if (g.n >= ATTACKS.length || !home(b)) bombs(b, ev);
  }
  if (attackOf(b).over && beside(b)) g.over = (g.over || 335) + dt;   // the clock the city runs under us by: its middle is there at 360
  place(b);
  stepShips(b, dt, ev); stepEnemies(b, dt, ev);
  return ev;
}
function stepEnemies(b, dt, ev) {
  const g = b.guard;
  for (let i = b.enemies.length - 1; i >= 0; i--) {
    const e = b.enemies[i];
    if (e.state === 'down') {
      if (!e.counted) { e.counted = true; g.got++; }
      e.v[1] -= 42 * dt; e.fallT += dt; for (let k = 0; k < 3; k++) e.p[k] += e.v[k] * dt; e.nose = null;
      if (e.fallT >= ENEMY.fall) { ev.push({type: 'boom', p: [...e.p]}); b.enemies.splice(i, 1); }
      continue;
    }
    if (g.stage === 'drop' || g.stage === 'climb') { // the whole fight slides past with the formation while we go through the cloud
      const y = G.under * (1 - g.up); e.p[1] += y - (e.yo ?? y); e.yo = y;
    }
    stepFighter(b, e, dt, ev);
    if (e.leave && len3(e.p) > 1500) b.enemies.splice(i, 1);
  }
}
function bombs(b, ev) { b.phase = 'drop'; b.phaseT = 0; ev.push({type: 'drop'}); say(ev, 'BOMBARDIER', home(b) ? 'Bombs away! Bombs away!' : 'Nobody left to follow. Turn for home.'); }
// how it went, ship by ship, for the last screen
export const tally = (b) => b.squad.ships.map((s) => ({name: s.name, home: alive(s), saves: s.saves || 0, lostIn: s.lostIn || 0, hurt: s.state !== 'ok'}));
// driven off: whoever we leave alone has to live through the rest of it without us
function leaveHer(b, ev) {
  for (const id of b.guard.targets) { const s = b.squad.ships[id]; if (alive(s)) s.hp -= 25 + b.guard.rnd() * 40; }
}
// where the turret should look when the cloud opens: at the ship that was called, a little above her where the fighters are
export function lookAt(b) { const s = b.squad.ships[b.guard.targets[0]], a = attackOf(b), q = SLOTS[0]; if (!s) return null; const p = [q[0] * b.guard.side, HER[gunFor(a)], q[2] + 26]; return {az: Math.atan2(p[0], -p[2]), el: Math.atan2(p[1], Math.hypot(p[0], p[2])) - 0.05, gun: gunFor(a)}; }
// the sky for it: moonlit cloud close under us while we wait, white in the drop, and beside them the cloud we came out of broken overhead, with the lower layer far down
export function guardSky(b) {
  const g = b.guard;
  const w = white(b), under = beside(b), city = under && !!g.over;
  return {top: filmed(b) ? CEIL : under ? 430 : -150, low: city ? -9000 : under ? -1900 : -900, bottom: -9000, white: w, murk: w, under: 0, ground: -5200, city: city ? 1 : 0, run: g.over || 0, light: under ? 1 : 0, side: b.guard.side, storm: 0, buffet: w, feet: under ? 18000 : 20500};
}
