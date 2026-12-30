// one piece at a time (stutter 12-30): a long build is cut in pieces of at most BUDGET ms; slice() is awaited between them and gives the page back
// (a frame is drawn, input is read) only when the piece has used its time. performance.now is wall time, so a slow phone gets the same cut.
export const BUDGET = 8;
export function makeSlice(budget = BUDGET, now = () => performance.now(), later = (f) => setTimeout(f, 0)) {
  let t0 = now(), yields = 0;
  const slice = () => { if (now() - t0 < (typeof budget === 'function' ? budget() : budget)) return undefined; yields++; return new Promise((ok) => later(() => { t0 = now(); ok(); })); };
  slice.reset = () => { t0 = now(); }; slice.count = () => yields;
  return slice;
}
