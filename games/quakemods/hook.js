// Our own grappling hook for the WebQuake engine: no mod file and no game data in it, so it works with whatever the player has loaded.
// Hold to throw, hold on to be pulled, let go to drop with the speed you have. It runs in the engine's own server step, just before the
// players move, so walls and doors stop you as they always do. SPDX-License-Identifier: GPL-2.0-only
export const HOOK = {reach: 1200, throw: 2400, pull: 780, near: 40};

export function installHook(w = window) {
  const {Cmd, SV, PR, CL, R, Vec, Host} = w, E = PR.entvars;
  let want = false, line = null;   // line: {at, ent, off, lands} once thrown
  const state = {throws: 0, hits: 0, get line() { return line && {at: [...line.at], landed: line.landed}; }};
  Cmd.AddCommand('+hook', () => { want = true; });
  Cmd.AddCommand('-hook', () => { want = false; line = null; });

  const vec = (e, k) => [e.v_float[k], e.v_float[k + 1], e.v_float[k + 2]];
  const eye = (e) => { const o = vec(e, E.origin), v = vec(e, E.view_ofs); return [o[0] + v[0], o[1] + v[1], o[2] + v[2] - 6]; };
  const hand = (e, o) => { const f = [], r = [], u = []; Vec.AngleVectors(vec(e, E.v_angle), f, r, u); return o.map((x, i) => x + f[i] * 14 + r[i] * 9 - u[i] * 7); };   // the chain leaves from low on the right, so you see it from the side
  const click = (e, name) => { if (SV.server.sound_precache.includes(name)) SV.StartSound(e, 1, name, 200, 1.0); };
  function rope(e, a, b) {   // a chain of links with a claw at its end, drawn again every frame from the engine's own dots
    const f = [], r = [], u = [], dots = [], d = b.map((x, i) => x - a[i]), len = Math.hypot(...d), n = Math.min(130, Math.floor(len / 5)); Vec.AngleVectors(vec(e, E.v_angle), f, r, u);
    const dot = (p, x, y, z, color) => dots.push([p.map((q, i) => q + r[i] * x + u[i] * y + f[i] * z), color]);
    for (let i = 1; i <= n; i++) { const k = i / (n + 1), p = a.map((x, j) => x + d[j] * k), w = Math.abs(Math.sin(i * 0.62)) * 1.5; dot(p, w, w * 0.6, 0, 13); dot(p, -w, -w * 0.6, 0, 7); }
    for (let i = 0; i < 9; i++) { const t = i / 8 * 2.4 - 1.2, x = Math.sin(t) * 9, y = -Math.cos(t) * 9 + 6; dot(b, x, y, -3, 14); dot(b, x * 0.8, y * 0.8 + 1, -3, 9); }
    const got = R.AllocParticles(dots.length);
    got.forEach((at, i) => Object.assign(R.particles[at], {vel: [0, 0, 0], type: R.ptype.tracer, color: dots[i][1], die: CL.state.time + 0.03, org: dots[i][0]}));
  }
  function step() {
    const c = SV.svs.clients?.[0], e = c?.active && c.spawned !== false ? c.edict : null;
    if (!e || e.v_float[E.health] <= 0 || e.v_float[E.movetype] !== SV.movetype.walk) { line = null; return; }
    if (!want) { line = null; return; }
    const from = eye(e);
    if (!line) {
      const f = []; Vec.AngleVectors(vec(e, E.v_angle), f);
      const to = from.map((x, i) => x + f[i] * HOOK.reach), t = SV.Move(from, [0, 0, 0], [0, 0, 0], to, SV.move.normal, e), at = [...t.endpos];
      state.throws++; click(e, 'weapons/ax1.wav');
      const sky = t.fraction < 1 && SV.PointContents(at.map((x, i) => x + f[i] * 2)) === -6;
      line = {at, start: from, born: SV.server.time, hit: t.fraction < 1 && !sky, fly: Math.hypot(...at.map((x, i) => x - from[i])) / HOOK.throw, landed: false, ent: t.ent && t.ent.num > 0 ? t.ent : null};
      if (line.ent) line.off = at.map((x, i) => x - line.ent.v_float[E.origin + i]);
    }
    const age = SV.server.time - line.born;
    if (!line.landed) {
      const k = Math.min(1, age / Math.max(0.01, line.fly)); rope(e, hand(e, from), from.map((x, i) => x + (line.at[i] - x) * k));
      if (k < 1) return;
      if (!line.hit) { want = false; line = null; return; }   // it reached nothing: press again
      line.landed = true; state.hits++; click(e, 'player/axhit2.wav');
    }
    if (line.ent) { if (line.ent.free) { want = false; line = null; return; } line.at = line.off.map((x, i) => x + line.ent.v_float[E.origin + i]); }   // a lift, a door, a monster: the hook goes with it
    if (Math.hypot(...line.at.map((x, i) => x - from[i])) > 60) rope(e, hand(e, from), line.at);
    const d = line.at.map((x, i) => x - from[i]), len = Math.hypot(...d) || 1, speed = len < HOOK.near ? 0 : Math.min(HOOK.pull, len * 7);
    for (let i = 0; i < 3; i++) e.v_float[E.velocity + i] = d[i] / len * speed;
    e.v_float[E.velocity + 2] += SV.gravity.value * Host.frametime;   // the engine takes this much off again in the same step: the pull is straight
    e.v_float[E.flags] = e.v_float[E.flags] & ~SV.fl.onground;
  }
  const physics = SV.Physics;
  SV.Physics = function () { if (SV.server.active && !SV.server.loading) step(); physics(); };
  return state;
}
