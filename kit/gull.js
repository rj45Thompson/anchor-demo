// kit/gull.js: one flying gull for every scene that has the volley/models/seagull.glb (Wobble Tower, the kit stage, the volley beach).
//  - the model is a static mesh, beak towards -z, up +y, wings spread along x in a raised V; there is no skeleton, so the wings flap in the vertex shader (bend round the shoulder, the outer half lags)
//  - the heading always comes from the real movement (atan2 of the velocity), turned on a rate limit, with a bank of up to 25 degrees into the turn; the path is a figure eight
//  - the flap pattern is a gull's: 3 to 5 flaps, then 1.5 to 3 s of gliding, every bird in its own phase; it rises a little while flapping and sinks while gliding
// The maths (makeGullFlight, wingTip) has no three.js in it and is tested in kit/gull.test.mjs. useGull(T, object3d, opts) is the glue: it patches the material of every mesh below the object.
const TAU = Math.PI * 2, wrap = (a) => a - TAU * Math.round(a / TAU), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const BEAK = [0, 0, -1];           // the beak points to -z in the model's own frame (found by looking at the model from above)
export const SHOULDER = 0.18, PIVOT_Y = 0.43, LAG = 1.7;   // wing root |x| (of a half span of 1), pivot height as a fraction of the body height (0 = feet, 1 = back), phase lag per unit of span
export const FLAP = { mid: -0.25, amp: 0.65, glide: -0.45 };   // radians from the model's raised V: flapping swings it between about -0.9 and +0.4, gliding holds -0.45
export const MAX_BANK = 25 * Math.PI / 180, MAX_TURN = 2.0;     // bank limit, heading rate limit in rad/s
const rngOf = (seed) => { let s = (seed * 2654435761) >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };

/** a gull's flight, no three.js: call step(dt) every frame, read the pose. cfg: centre {x,y,z}, radii rx rz, speed (rad/s along the figure eight), phase, seed */
export function makeGullFlight({ cx = 0, cy = 10, cz = -8, rx = 7, rz = 3.2, speed = 0.3, phase = 0, seed = 1 } = {}) {
  const rnd = rngOf(seed); const g = { s: phase, yaw: null, bank: 0, pitch: 0, yOff: 0, mode: 'glide', left: 0.5 + rnd() * 2.5, flapPhase: rnd() * TAU, amp: 0, mid: FLAP.glide, x: 0, y: cy, z: cz, vx: 0, vz: 0, turn: 0, focusY: cy, flaps: 0 };
  const pos = () => { g.x = cx + rx * Math.sin(g.s); g.z = cz + rz * Math.sin(2 * g.s); };
  pos(); g.focusY = cy;
  g.step = (dt, focusY) => {
    g.s += speed * dt; const x0 = g.x, z0 = g.z; pos(); g.vx = (g.x - x0) / dt; g.vz = (g.z - z0) / dt;
    const want = Math.atan2(-g.vx, -g.vz);      // beak is -z: a yaw of w turns the beak to (-sin w, -cos w), so this is the yaw that puts the beak on the velocity
    if (g.yaw === null) g.yaw = want; const d = clamp(wrap(want - g.yaw), -MAX_TURN * dt, MAX_TURN * dt); g.yaw = wrap(g.yaw + d); g.turn += (d / dt - g.turn) * Math.min(1, dt * 4);
    g.bank += (clamp(g.turn * 0.55, -MAX_BANK, MAX_BANK) - g.bank) * Math.min(1, dt * 3);
    g.left -= dt; if (g.left <= 0) { if (g.mode === 'glide') { g.mode = 'flap'; g.flaps = 3 + Math.floor(rnd() * 3); g.left = g.flaps * (TAU / 15); g.flapPhase = 0; } else { g.mode = 'glide'; g.left = 1.5 + rnd() * 1.5; } }
    const flapping = g.mode === 'flap'; if (flapping) g.flapPhase += dt * 15;   // 15 rad/s is about 2.4 flaps a second
    g.amp += ((flapping ? FLAP.amp : 0) - g.amp) * Math.min(1, dt * 8); g.mid += ((flapping ? FLAP.mid : FLAP.glide) - g.mid) * Math.min(1, dt * 5);
    g.pitch += ((flapping ? 0.12 : -0.09) - g.pitch) * Math.min(1, dt * 2); g.yOff = clamp(g.yOff + (flapping ? 0.5 : -0.3) * dt, -1.1, 1.1);
    if (focusY !== undefined) g.focusY += (focusY - g.focusY) * Math.min(1, dt * 0.8);   // follows the camera up the tower, slowly
    g.y = g.focusY + g.yOff; return g;
  };
  return g;
}
/** height of a wing tip above the shoulder pivot for a flight state (the same bend as the vertex shader, on the raised-V rest pose of the model) */
export function wingTip(g, tipX = 0.93, tipY = 0.62, pivotY = -0.1) {
  const r = tipX - SHOULDER, h = tipY - pivotY, d = g.mid + g.amp * Math.sin(g.flapPhase - LAG * r); return pivotY + r * Math.sin(d) + h * Math.cos(d);
}

/** glue: patch the meshes below `obj` so their wings flap, and return update(t, dt, focusY) that moves obj along its own figure eight. T is three.js. */
export function useGull(T, obj, opts = {}) {
  const f = makeGullFlight(opts), meshes = []; obj.rotation.order = 'YXZ';
  obj.traverse((m) => { if (!m.isMesh || m.userData.gull) return; m.userData.gull = true; const geo = m.geometry; geo.computeBoundingBox(); const bb = geo.boundingBox, hw = Math.max(Math.abs(bb.min.x), Math.abs(bb.max.x)) || 1, py = bb.min.y + (bb.max.y - bb.min.y) * PIVOT_Y;
    const mat = m.material.clone(), u = { uMid: { value: FLAP.glide }, uAmp: { value: 0 }, uPhase: { value: 0 }, uSh: { value: SHOULDER * hw }, uPy: { value: py }, uHw: { value: hw } };
    mat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, u); sh.vertexShader = 'uniform float uMid, uAmp, uPhase, uSh, uPy, uHw;\n' + sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = vec3(position);
      { float ax = abs(position.x), r = max(ax - uSh, 0.0); if (r > 0.0) { float u1 = r / uHw, w = smoothstep(0.0, 0.1, u1), d = (uMid + uAmp * sin(uPhase - ${LAG.toFixed(2)} * u1)) * w, h = position.y - uPy, c = cos(d), s = sin(d);
        transformed.x = sign(position.x) * (uSh + r * c - h * s); transformed.y = uPy + r * s + h * c; } }`); };
    mat.customProgramCacheKey = () => 'kit-gull-flap'; m.material = mat; m.frustumCulled = false; meshes.push(u); });
  return { flight: f, update(t, dt, focusY) { dt = Math.min(dt || 0.016, 0.1); f.step(dt, focusY); obj.position.set(f.x, f.y, f.z); obj.rotation.set(f.pitch, f.yaw, f.bank); for (const u of meshes) { u.uMid.value = f.mid; u.uAmp.value = f.amp; u.uPhase.value = f.flapPhase; } } };
}
