// Only with ?test=1: a hand for whoever tests the game without one. It turns the gun as a person would (so many radians a second, aiming a little off), and it never pulls the trigger.
//   __dday.aimAt('nearest')              goes for the nearest fighter and stays with the nearest until it is told otherwise; {speed: radians a second, error: degrees} may follow
//   __dday.aimAt(null)                   lets go          __dday.fire(true / false)   the trigger          __dday.state()   what is going on, as plain numbers
//   __dday.clutch(true / false)          the clutch of a jammed gun          __dday.lever('down' / 'right')   its lever: down, right, down, then the clutch out clears it
//   __dday.unjam(true / false)           clears every jam by itself at a person's pace (aimAt switches it on; {unjam: false} leaves the jams to you); {wait: seconds before he starts, each: seconds a move} may follow
import {STATIONS, ORDER, GUN, clampAim, wrap, otherGun, D2R} from './rules.js';
import {PATH, CLUTCH} from './jam.js';
export function testHand(D, setStation, jam) {
  let on = null, last = 0, wa = 0, we = 0, ta = 0, te = 0, next = 0, off = null, who = null, dry = 0;
  const old = D.aimAt, name = (i) => D.battle.squad.ships[i]?.name || 'a bomber', far = (e) => Math.hypot(...e.p), live = () => D.battle.enemies.filter((e) => e.state !== 'down' && !e.leave);
  const at = (e) => { const l = far(e), q = e.p.map((c, i) => c + e.v[i] * l / GUN.speed); return [Math.atan2(q[0], -q[2]), Math.atan2(q[1], Math.hypot(q[0], q[2]))]; };
  const miss = (s, az, el) => { const c = clampAim(STATIONS[s], az, el); return Math.hypot(wrap(c.az - az), c.el - el); };
  function step(now) {
    requestAnimationFrame(step); const dt = Math.min(0.1, (now - last) / 1000), S = D.S; last = now;
    if (!on || S.mode !== 'play' || D.battle.phase !== 'run') { off = who = null; return; }
    const e = live().sort((a, b) => far(a) - far(b))[0]; who = e || null; if (!e) { off = null; return; }
    const [az, el] = at(e);
    if (miss(S.station, az, el) > 0.05 && S.moving <= 0) { const to = ORDER.find((k) => S.guns[k].ammo > 0 && miss(k, az, el) < 0.02); if (to) { setStation(to); return; } }
    if (S.guns[S.station].ammo > 0) dry = now; else if (now - dry > 1500 && S.moving <= 0) { const to = otherGun(S.station, S.guns, D.battle.enemies); if (to) { dry = now; setStation(to); return; } }   // an empty gun: he takes the one the game points at
    if (now > next) { next = now + 500; ta = (Math.random() + Math.random() - 1) * on.error * D2R * 1.6; te = (Math.random() + Math.random() - 1) * on.error * D2R * 1.6; }
    wa += (ta - wa) * 3 * dt; we += (te - we) * 3 * dt;
    const w = S.want[S.station], x = wrap(az + wa - w.az), y = el + we - w.el, n = Math.hypot(x, y), k = n > 0 ? Math.min(1, on.speed * dt / n) : 0;
    Object.assign(w, clampAim(STATIONS[S.station], w.az + x * k, w.el + y * k)); const a = S.aim[S.station]; off = Math.hypot(wrap(az - a.az), el - a.el) / D2R;
  }
  requestAnimationFrame(step);
  let clear = null, since = 0, moved = 0, foot = false;
  setInterval(() => {
    if (!clear) return;
    const g = D.S.guns[D.S.station], t = performance.now() / 1000;
    if (jam.easy) { if (!since) since = t; if (t - since > clear.wait && !foot) { foot = true; jam.foot(true); } return; }
    if (!jam.active) { if (foot) { foot = false; jam.foot(false); } since = 0; return; }
    if (!since) since = moved = t;
    if (t - since < clear.wait) return;
    if (!g.jam || g.jam.step >= PATH.length) { if (foot && g.jam) { foot = false; jam.foot(false); } return; }
    if (!foot) { foot = true; jam.foot(true); moved = t; }
    if (g.jam.pedal >= CLUTCH.in && g.jam.busy <= 0 && t - moved > clear.each) { moved = t; jam.lever(PATH[g.jam.step].dir); }
  }, 50);
  D.clutch = (on) => jam.foot(on); D.lever = (dir) => jam.lever(dir);
  D.unjam = (on = true, o = {}) => { clear = on ? {wait: 1.2, each: 0.7, ...o} : null; if (!on && foot) { foot = false; jam.foot(false); } };
  D.aimAt = (a, b) => { if (a === 'nearest') { on = {speed: 1.2, error: 1.5, ...b}; if (on.unjam !== false) D.unjam(true); return; } on = null; if (a !== null) old(a, b); };
  D.state = () => {
    const b = D.battle, S = D.S, ships = b.squad.ships.filter((s) => !b.guard || !s.escort || s.name);
    return {mode: S.mode, phase: b.phase, stage: b.guard?.stage || null, attack: b.guard?.n ?? null, seconds: +b.t.toFixed(1), kills: b.kills, bombersHome: ships.filter((s) => s.state === 'ok').length, bombers: ships.length,
      ships: ships.map((s) => ({name: s.name, health: s.hp === undefined ? null : Math.round(s.hp), state: s.state})), ourHealth: Math.round(100 - b.damage),
      gun: S.station, ammo: S.guns[S.station].ammo, allAmmo: Object.fromEntries(ORDER.map((k) => [k, S.guns[k].ammo])), heat: +S.guns[S.station].heat.toFixed(2), jammed: !!S.guns[S.station].locked, jamStep: S.guns[S.station].jam?.step ?? null, firing: !!S.firing,
      aimingAt: who ? {id: who.id, kind: who.kind, metres: Math.round(far(who)), degreesOff: off === null ? null : +off.toFixed(1)} : null,
      enemies: live().map((e) => ({id: e.id, kind: e.kind, metres: Math.round(far(e)), attacks: e.prey == null ? 'us' : name(e.prey), firing: !!e.firing}))};
  };
}
