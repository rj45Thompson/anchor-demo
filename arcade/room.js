// The arcade room's rules, no DOM: which cabinets stand where, where the player may walk, which cabinet is in reach.
// Floor units are metres; x runs left to right, z toward the camera. main.js draws it, arcade.test.mjs checks it.

export const CAB_SIZE = {w: 1.7, d: 1.2};
export const CABINETS = [
  {id: 'tidewall', title: 'TIDEWALL', url: '../tidewall/', keepEsc: true, x: -3, z: -3, color: 0x14b8c4},
  {id: 'breakout', title: 'RÉSUMÉ BREAKOUT', url: '../games/resume-arkanoid.html', x: 0, z: -3, color: 0x8b5cf6},
  {id: 'dragrace', title: 'DRAG RACE', url: '../dragrace/', x: 3, z: -3, color: 0xff5a1f},
];
// the walk area stops in front of the cabinets, so there is nothing to collide with
export const BOUNDS = {minX: -5.6, maxX: 5.6, minZ: -1.9, maxZ: 3.2};
export const START = {x: 0, z: 1.4};
export const REACH = 1.2;
export const SPEED = 3.6;
export const ARRIVE = 0.08;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const clampToRoom = (x, z) => ({x: clamp(x, BOUNDS.minX, BOUNDS.maxX), z: clamp(z, BOUNDS.minZ, BOUNDS.maxZ)});

// where the player stands to play: just in front of the control deck
export const frontSpot = (cab) => clampToRoom(cab.x, cab.z + CAB_SIZE.d / 2 + 0.75);

export function cabinetInReach(x, z) {
  let best = null, bd = REACH;
  for (const c of CABINETS) {
    const s = frontSpot(c), d = Math.hypot(x - s.x, z - s.z);
    if (d <= bd) { best = c; bd = d; }
  }
  return best;
}

// keys and stick -> a direction no longer than 1. held: a Set of KeyboardEvent.code; stick: {x, y} with y down
export function inputDir(held, stick = {x: 0, y: 0}) {
  const has = (...codes) => codes.some((c) => held.has(c));
  let x = (has('KeyD', 'ArrowRight') ? 1 : 0) - (has('KeyA', 'ArrowLeft') ? 1 : 0) + stick.x;
  let z = (has('KeyS', 'ArrowDown') ? 1 : 0) - (has('KeyW', 'ArrowUp') ? 1 : 0) + stick.y;
  const len = Math.hypot(x, z);
  if (len > 1) { x /= len; z /= len; }
  return {x, z};
}

// one step. Keys or stick win over a click target; the target is dropped on arrival.
export function step(pos, target, dir, dt) {
  const manual = Math.hypot(dir.x, dir.z) > 0.15;
  if (manual) target = null;
  let dx = 0, dz = 0;
  if (manual) { dx = dir.x * SPEED * dt; dz = dir.z * SPEED * dt; }
  else if (target) {
    const tx = target.x - pos.x, tz = target.z - pos.z, d = Math.hypot(tx, tz), go = Math.min(d, SPEED * dt);
    if (d <= ARRIVE) target = null;
    else { dx = tx / d * go; dz = tz / d * go; }
  }
  const next = clampToRoom(pos.x + dx, pos.z + dz);
  const moved = Math.hypot(next.x - pos.x, next.z - pos.z);
  return {pos: next, target, moved, heading: moved > 1e-5 ? Math.atan2(next.x - pos.x, next.z - pos.z) : null};
}
