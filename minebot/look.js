// The look after a purchase: what the shop bought, and the hold that stops the world for 1.2 s while the camera shows it.
// Pure logic (no DOM, no three.js) so it can be tested in node: check(w) after the sim steps, holding() says whether the sim may run.
import {IMPROVE, SHOP} from './game.js';
export const LOOK_SECONDS = 1.2;
const tKey = (t) => (t.lvl || 0) * 2 + (t.up ? 1 : 0);
export function createLook() {
  let prevSig = null, prevW = null, seen = {}, cur = null; const tState = new WeakMap();
  return {
    get current() { return cur; },
    holding() { return !!cur; },
    end() { cur = null; },
    tick(dt) { if (cur) { cur.t += dt; if (cur.t >= LOOK_SECONDS) cur = null; } return cur; },
    // call once per frame after the sim steps; returns a new look descriptor or null
    check(w, running = true) {
      if (cur || w.over || !running) { prevSig = null; return null; }
      if (prevW !== w) { prevW = w; prevSig = null; seen = {}; }
      const s = {d2: !!w.drone2, drill: !!w.bot.drill, cargo: !!w.bot.cargo, tracks: !!w.bot.tracks}, p = prevSig; prevSig = s;
      const changed = w.turrets.find((t) => tState.has(t) && tState.get(t) !== tKey(t)), fresh = w.turrets.find((t) => !tState.has(t));
      for (const t of w.turrets) tState.set(t, tKey(t));
      if (!p) return null;
      let d = null;
      if (changed && changed.lvl > 1) d = {kind: 'elite', fn: () => changed, h: 1.9, wid: 3.4, bias: 0.75, name: 'DOUBLE TURRET', line: 'Hits ' + SHOP.eliteDps + 'x harder, reaches ' + Math.round((SHOP.eliteRange / SHOP.turretRange - 1) * 100) + '% further', mask: 1 | 2 | 4};
      else if (changed) d = {kind: 'up', fn: () => changed, h: 1.2, wid: 2.8, bias: 0.5, name: 'UPGRADED TURRET', line: 'Hits ' + SHOP.upDps + 'x harder, and hurts armour', mask: 1 | 2 | 4};
      else if (fresh) d = {kind: 'turret', fn: () => fresh, h: 1.2, wid: 2.8, bias: 0.5, name: 'NEW TURRET', line: 'Shoots pirates that come close', mask: 1 | 2 | 4};
      else if (s.d2 && !p.d2) d = {kind: 'drone', fn: () => w.drone2, h: 3.2, wid: 4.4, name: 'SECOND DRONE', line: IMPROVE.second.line, mask: 1 | 8 | 16, face: 'd2'};
      else for (const k of ['drill', 'cargo', 'tracks']) if (s[k] && !p[k]) { d = {kind: k, fn: () => w.drone, h: 3.2, wid: 4.4, name: IMPROVE[k].name.toUpperCase(), line: IMPROVE[k].line, mask: 2 | 8 | 16, face: 'bot'}; break; }
      if (!d || seen[d.kind] === w.wave) return null;
      seen[d.kind] = w.wave; d.t = 0; cur = d; return d;
    },
  };
}
