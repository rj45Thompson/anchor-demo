// Watch a demo: a player that plays itself, a touch human. Each note lands a few
// milliseconds either side of the line and about one in thirty is dropped, from a hash
// of the gem, so a demo run is the same every time. Star power goes off when ready.
// Pure: it returns the events a real player would make; the page feeds them to the
// same handle() the keyboard uses (tests/demo.test.mjs).
export const DEMO = { spread: 0.07, dropRate: 0.033, minHold: 0.09 };

export function roll(n) {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function createDemo() {
  return { i: 0, holds: new Map() };
}

// The events for song time `t`: a list of { pressed, released, star }, in order. Late
// frames are fine: a gem is pressed at the first frame after its moment however late,
// and scoring judges it like any late press.
export function demoStep(demo, gems, t, starIsReady) {
  const out = [];
  const released = [];
  for (const [lane, until] of demo.holds) if (t >= until) { released.push(lane); demo.holds.delete(lane); }
  if (released.length) out.push({ pressed: [], released, star: false });
  const pressed = [];
  while (demo.i < gems.length) {
    const g = gems[demo.i];
    if (t < g.t + (roll(g.id + 0.5) - 0.5) * DEMO.spread) break;
    demo.i += 1;
    if (roll(g.id) < DEMO.dropRate) continue;
    if (demo.holds.has(g.lane) || pressed.includes(g.lane)) {
      if (pressed.length) { out.push({ pressed: pressed.splice(0), released: [], star: false }); }
      out.push({ pressed: [], released: [g.lane], star: false });
    }
    pressed.push(g.lane);
    demo.holds.set(g.lane, t + Math.max(DEMO.minHold, g.len || 0));
  }
  if (pressed.length || starIsReady) out.push({ pressed, released: [], star: !!starIsReady });
  return out;
}
