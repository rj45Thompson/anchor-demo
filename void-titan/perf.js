/* perf.js - lag (RJ 12-13 "lag makes controls feel sluggish"): a device that cannot keep up sheds effects instead of dropping frames.
   Step 1: fewer pixels and no light shafts. Step 2: fewer still and no cast shadows (heroes keep their ground blobs). It only steps
   down, never back up, so the picture does not pump. No imports: the node test reads it as it is. */
export const SLOW_MS = 24, HOLD_S = 2.5, STEPS = 2;   // slower than ~42 frames a second, for this long
export function createPerf() {
  let avg = 16.7, slow = 0, step = 0;
  return {
    frame(dt, hidden) {
      if (hidden || !(dt > 0)) return step;   // a tab in the background draws slowly on purpose
      const ms = Math.min(dt, .1) * 1000;
      avg += (ms - avg) * Math.min(1, dt * 3);
      slow = avg > SLOW_MS ? slow + Math.min(dt, .1) : 0;
      if (slow > HOLD_S && step < STEPS) { step++; slow = 0; avg = 16.7; }
      return step;
    },
  };
}
