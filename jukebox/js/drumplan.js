// What the drummer's hands and foot do, and when. Pure functions (tests/drummer.test.mjs); drummer.js moves the body.
// Drum lanes are parts.js's: 0 kick, 1 snare, 2 hi-hat, 3 tom, 4 crash.

// Where each drum is struck, in the kit model's own units (models/venue_drumkit.glb, front of the kit toward -z,
// the drummer at +z looking -z, so the drummer's left is -x).
export const STRIKES = {
  snare: [-0.30, 0.04, 0.11],
  hihat: [-0.54, 0.17, 0.07],
  tomHi: [-0.15, 0.31, -0.14],
  tomLo: [0.25, 0.31, -0.14],
  floor: [0.50, 0.11, 0.12],
  crash: [-0.50, 0.52, -0.06],
  ride: [0.50, 0.52, -0.06],
};
// Where a hand rests with nothing to hit.
export const REST = { left: "snare", right: "hihat" };

// The hits of each limb, in time order: { left: [{ t, at }], right: [...], kick: [t] }.
// The left hand takes the snare; the right takes hi-hat, toms and cymbals. Toms and crashes alternate between the
// two of each. A snare and a second right-hand drum at once use both hands, one drum each.
export function limbPlan(events) {
  const plan = { left: [], right: [], kick: [] };
  let tom = 0, crash = 0, last = -Infinity;
  for (const e of events) {
    if (e.t < last) throw new Error(`drum events out of order at ${e.t}`);
    last = e.t;
    const lanes = e.lanes;
    if (lanes.includes(0)) plan.kick.push(e.t);
    if (lanes.includes(1)) plan.left.push({ t: e.t, at: "snare" });
    const others = [];
    if (lanes.includes(4)) others.push(crash++ % 2 ? "crash" : "ride");
    if (lanes.includes(3)) others.push(["tomHi", "tomLo", "floor"][tom++ % 3]);
    if (lanes.includes(2)) others.push("hihat");
    if (others.length) plan.right.push({ t: e.t, at: others[0] });
    if (others.length > 1 && !lanes.includes(1)) plan.left.push({ t: e.t, at: others[1] });
  }
  return plan;
}

// A plain rock beat for when a song has no drum chart (the join screen, a live song, your own file):
// kick on one and three, snare on two and four, hi-hat on the eighths, a crash every fourth bar.
export function beatPattern(bpm, from, to) {
  if (!(bpm > 0)) throw new Error(`bpm must be above 0, got ${bpm}`);
  const half = 30 / bpm, out = [];
  for (let i = Math.ceil(from / half); i * half <= to; i++) {
    const n = ((i % 8) + 8) % 8, lanes = [];
    if (n === 0 || n === 4) lanes.push(0);
    if (n === 2 || n === 6) lanes.push(1);
    if ((((i % 32) + 32) % 32) === 0) lanes.push(4); else lanes.push(2);
    out.push({ t: i * half, lanes });
  }
  return out;
}

// The index of the first hit at or after `now` (hits sorted by .t).
function nextIndex(hits, now, time) {
  let lo = 0, hi = hits.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (time(hits[m]) < now) lo = m + 1; else hi = m; }
  return lo;
}

const clamp01 = (x) => Math.max(0, Math.min(1, x));
export const RISE = 0.09, FALL = 0.12, TRAVEL = 0.22;

// Where a hand is at `now`: going from drum `from` to drum `to` (`k` of the way there) and `lift` (0..1) above the
// head. Lift is 0 exactly on a hit.
export function handAt(hits, now, rest) {
  const i = nextIndex(hits, now, (h) => h.t);
  const prev = hits[i - 1], next = hits[i];
  const from = prev ? prev.at : rest;
  const to = next && next.t - now < 1.5 ? next.at : from;
  const since = prev ? now - prev.t : Infinity, until = next ? next.t - now : Infinity;
  const gap = prev && next ? next.t - prev.t : Infinity;
  const travel = Math.min(TRAVEL, gap);
  return { from, to, k: clamp01(1 - until / travel), lift: clamp01(Math.min(since / RISE, until / FALL, 1)) };
}

// How far the kick pedal is pushed down, 0..1.
export function kickAt(kicks, now) {
  const i = nextIndex(kicks, now, (t) => t);
  const since = i > 0 ? now - kicks[i - 1] : Infinity, until = i < kicks.length ? kicks[i] - now : Infinity;
  return Math.max(clamp01(1 - since / 0.12), clamp01(1 - until / 0.08));
}
