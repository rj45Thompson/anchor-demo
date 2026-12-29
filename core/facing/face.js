/* core/facing/face.js: ONE function writes which way a fighter faces. face(f, dir, why) sets f.face to -1 or +1 (0 or NaN changes nothing) and remembers why.
   Every game with a left/right fighter should call it instead of `f.face = ...`: core/facing/facing.test.mjs fails when any other line assigns .face,
   so a bad direction has exactly one way in, and `f.faceWhy` says who last wrote it (logs and tests). No DOM, no three.js. */
export function face(f, dir, why = '?') {
  const d = dir < 0 ? -1 : dir > 0 ? 1 : 0;   // NaN, undefined and 0 are "no opinion"
  if (!d) return f.face;
  f.face = d; f.faceWhy = why; return d;
}
// the direction a body is drawn in, measured from the bones: forward = up x (right side - left side), flattened. Returns a yaw (0 = +z, as three.js rotation.y) or null
export function measuredYaw(P) {   // P: {hipsL, hipsR, shL, shR} world points {x,y,z}; hips and shoulders are averaged so a twist of the spine does not fool it
  const sx = (P.hipsR.x - P.hipsL.x) + (P.shR.x - P.shL.x), sz = (P.hipsR.z - P.hipsL.z) + (P.shR.z - P.shL.z);
  if (Math.hypot(sx, sz) < 1e-4) return null;
  // forward = up(0,1,0) x side(sx,0,sz) = (sz, 0, -sx)
  return Math.atan2(sz, -sx);
}
export const angleBetween = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
/* The last word is the picture: feed it, once per drawn frame, the measured yaw and the yaw the rules want. free = not down, held, getting up or in a move that turns.
   After `frames` frames in a row more than `limit` radians apart while free, it says "fix": the caller sets the body right at once and logs the state. */
export class FacingGuard {
  constructor({limit = Math.PI / 2, frames = 2} = {}) { this.limit = limit; this.frames = frames; this.n = 0; this.fixes = 0; }
  check(measured, wanted, free) {
    if (!free || measured == null || angleBetween(measured, wanted) <= this.limit) { this.n = 0; return false; }
    if (++this.n < this.frames) return false;
    this.n = 0; this.fixes++; return true;
  }
}
