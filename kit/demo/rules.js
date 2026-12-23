// Tiny demo rules for the kit: "Dot Dash" - a dot appears at random; the seat that is nearer when it is grabbed scores. Humans press their key, CPUs react with a delay.
export const rules = {
  players: { min: 1, max: 4, def: 2 }, time: 30, shortTime: 8,
  init: ({ seats, rng }) => ({ n: seats.length, score: seats.map(() => 0), dot: { x: rng(), y: rng(), t: 0 }, wait: 0.5, events: [], rt: seats.map(() => rng.range(0.25, 0.7)) }),
  step(s, inputs, dt, rng) {
    s.wait -= dt; if (s.wait > 0) { s.dot.live = false; s.dot.t = 0; return; } s.dot.t += dt; s.dot.live = true;
    inputs.forEach((inp, i) => { if (s.dot.live && inp?.grab && s.dot.t > 0.05) { s.score[i]++; s.events.push({ type: 'grab', seat: i }); s.dot = { x: rng(), y: rng(), t: 0 }; s.wait = rng.range(0.3, 1); } });
  },
  ai: (s, i, rng) => (s.dot.live && s.dot.t > s.rt[i] ? { grab: true } : null),
  score: (s) => s.score, over: () => false,
};
