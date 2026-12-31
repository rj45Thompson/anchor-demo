// The look after a purchase: what the shop bought, and the hold that stops the world for 1.2 s while the camera shows it.
// Pure logic (no DOM, no three.js) so it can be tested in node: check(w) after the sim steps, holding() says whether the sim may run.
import {IMPROVE, SHOP} from './game.js';
export const LOOK_SECONDS = 1.2;
const tKey = (t) => (t.lvl || 0) * 2 + (t.up ? 1 : 0);
// how the robot is turned for each upgrade so the new part shows (the camera sits at the game's side; -PI/2 faces it), and which part pulses
const ROBOT_YAW = {drill: 0.3, cargo: Math.PI / 2 - 0.55, tracks: 0.2, scan: 0.5, deep: 0.5, far: 0.5}, PART = {drill: 'tip', cargo: 'box', tracks: 'legs'}, ZOOM = {drill: 1, cargo: 1, tracks: 0.55};   // closer for the small parts: the tracks on the legs only
const VALUE = {drone: 900, elite: 400, tracks: 160, scan: 130, deep: 401, far: 800, cargo: 120, drill: 80, up: 70, turret: 60};   // the shop price: the most valuable purchase is shown first
export const MAX_QUEUE = 3, DUR_ONE = 1.2, DUR_MANY = 0.8, WAIT_EDIT = 5;
export function createLook() {
  let prevSig = null, prevW = null, seen = {}, cur = null, queue = [], waited = 0, batch = false; const tState = new WeakMap();
  const find = (w, p, s) => {   // everything that changed since the last frame, one entry per kind
    const out = [], changed = w.turrets.filter((t) => tState.has(t) && tState.get(t) !== tKey(t)), fresh = w.turrets.filter((t) => !tState.has(t));
    for (const t of w.turrets) tState.set(t, tKey(t));
    if (!p) return out;
    const el = changed.find((t) => t.lvl > 1), up = changed.find((t) => t.lvl <= 1), fr = fresh[0];
    if (el) out.push({kind: 'elite', fn: () => el, h: 1.9, wid: 3.4, bias: 0.75, name: 'DOUBLE TURRET', line: 'Hits ' + SHOP.eliteDps + 'x harder, reaches ' + Math.round((SHOP.eliteRange / SHOP.turretRange - 1) * 100) + '% further', mask: 1 | 2 | 4});
    if (up) out.push({kind: 'up', fn: () => up, h: 1.2, wid: 2.8, bias: 0.5, name: 'UPGRADED TURRET', line: 'Hits ' + SHOP.upDps + 'x harder, and hurts armour', mask: 1 | 2 | 4});
    if (fr) out.push({kind: 'turret', fn: () => fr, h: 1.2, wid: 2.8, bias: 0.5, name: 'NEW TURRET', line: 'Shoots pirates that come close', mask: 1 | 2 | 4});
    if (s.d2 && !p.d2) out.push({kind: 'drone', fn: () => w.drone2, h: 3.2, wid: 4.4, auto: true, name: 'SECOND DRONE', line: IMPROVE.second.line, mask: 1 | 8 | 16, face: 'd2'});
    for (const k of ['drill', 'cargo', 'tracks', 'scan', 'deep', 'far']) if (s[k] && !p[k]) out.push({kind: k, fn: () => w.drone, h: 3.2, wid: 4.4, auto: true, yaw: ROBOT_YAW[k], part: PART[k], zoom: ZOOM[k], aim: k === 'tracks', mid: k === 'drill', name: IMPROVE[k].name.toUpperCase(), line: IMPROVE[k].line, mask: 2 | 8 | 16, face: null});
    return out;
  };
  return {
    get current() { return cur; },
    get queued() { return queue.length; },
    holding() { return !!cur; },
    end() { cur = null; },
    tick(dt) { if (cur) { cur.t += dt; if (cur.t >= cur.dur) cur = null; } return cur; },
    // call once per frame after the sim steps: what was bought since the last frame joins the queue (most valuable first, at most three, once per wave and kind)
    check(w, running = true) {
      if (cur || w.over || !running) { prevSig = null; return; }
      if (prevW !== w) { prevW = w; prevSig = null; seen = {}; queue = []; }
      const s = {d2: !!w.drone2, drill: !!w.bot.drill, cargo: !!w.bot.cargo, tracks: !!w.bot.tracks, scan: !!w.bot.scan, deep: !!w.bot.deep, far: !!w.bot.far}, p = prevSig; prevSig = s;
      const found = find(w, p, s).filter((d) => seen[d.kind] !== w.wave).sort((a, b) => VALUE[b.kind] - VALUE[a.kind]).slice(0, Math.max(0, MAX_QUEUE - queue.length));
      for (const d of found) { seen[d.kind] = w.wave; queue.push(d); }
    },
    // the next look, if one may start now: not while the player is editing a rule (it waits, at most WAIT_EDIT seconds, then is dropped)
    take(editing, dt) {
      if (cur || !queue.length) { if (!queue.length) waited = 0; return null; }
      if (editing) { waited += dt; if (waited > WAIT_EDIT) { queue.length = 0; waited = 0; } return null; }
      waited = 0; const d = queue.shift(); d.t = 0; d.dur = (queue.length || batch) ? DUR_MANY : DUR_ONE; batch = queue.length > 0; cur = d; return d;
    },
  };
}
