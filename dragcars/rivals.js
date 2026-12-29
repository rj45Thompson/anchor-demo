// rivals.js - UC-38 the rival in the other lane. The owner 11-08: "make the car dragging behind you slower to start off, I can
// never catch it", "show the user's opponent", "the CPU you fight should have a personality and say things like the Wraith will
// never beat my (whatever)".
// A rival is a named driver in ANOTHER car from the lot. They leave the line a human reaction time after the green (the house run
// under them leaves ON the green, a reaction of 0.000 s, which no person matches: the owner's own run 11-08 reacted in 0.642 s), and
// they talk: a taunt while staged, a line when the lead changes, one at the finish. The names, the lines and the reaction times are
// the page's own (AUTHORED). The car's run is that car's own house run (drag.js houseRun, DERIVED), replayed late by the reaction.
// Pure (no three, no DOM): test/rivals.test.mjs.

// what a driver calls each car: the model's own name, from its READ title (data/listings.json)
export const SHORT = {
  tripo_hotrod: 'Hot Rod', tripo_muscle: 'Muscle', tripo_muscle_red: 'Red Muscle', tripo_hotrod_teal: 'Teal Hot Rod', tripo_import: 'Tuner', tripo_supercar: 'Supercar',
};
// one driver to each car. reaction: s after the green, before the jitter below. {mine} is the rival's car, {yours} the player's
export const DRIVERS = {
  tripo_muscle: { name: 'Big Lou', pron: 'his', reaction: 0.55, lines: {
    stage: ['Two and a half tonnes of {mine} says your {yours} goes home second.', 'I have raced bigger and better than a {yours}.'],
    ahead: ['Out of the way, coming through!', 'Feel that? That is a big V8.'], passed: ['Hey! Who said you could pass?', 'Not for long, pal.'],
    win: ['The {mine} never loses. Remember that.', 'Ha! Like I said.'], lose: ['Lucky. The {mine} was just warming up.', 'Okay, you got me. This time.'],
    red: ['Jumped it! Nobody wins like that.'], stall: ['Ha! Need a push?'] } },
  tripo_hotrod: { name: 'Marge', pron: 'her', reaction: 0.62, lines: {
    stage: ['Dear, my {mine} has been doing this since before your {yours} was a drawing.', 'Try to keep up with an old lady.'],
    ahead: ['Toodle-oo!', 'Manners, dear. Slow down.'], passed: ['Oh my.', 'Well, aren\'t you keen.'],
    win: ['Never underestimate a {mine}, sweetheart.', 'That was lovely. For me.'], lose: ['Well done, dear. Truly.', 'My {mine} and I will be back.'],
    red: ['Patience, dear. Wait for the green.'], stall: ['Oh dear. Clutch, sweetheart.'] } },
};
export const JITTER = 0.08;            // s: a rival's reaction varies this much either way from run to run (AUTHORED)
export const SAY_S = 2.6;              // s: a line stays up this long, and the next waits for it to go (one bubble at a time)

// the rival for a run: the car after the player's in the lot's order, then the one after that on the next run, never the player's
// own car. cars: the lot's keys in order; n: how many runs the player has started (any integer). -> { key, driver, reaction }
export function pickRival(playerKey, cars, n, rnd = Math.random) {
  const others = cars.filter((k) => k !== playerKey && DRIVERS[k]);
  if (!others.length) return null;
  const at = cars.indexOf(playerKey), order = at < 0 ? others : [...cars.slice(at + 1), ...cars.slice(0, at)].filter((k) => others.includes(k));
  const key = order[((n % order.length) + order.length) % order.length], d = DRIVERS[key];
  return { key, driver: d, name: d.name, reaction: Math.max(0.2, d.reaction + (rnd() * 2 - 1) * JITTER) };
}
// design review 12-16: with four PERFECT shifts the first race was still lost by 0.52 s, so a new player's first race could not be won.
// Until they have won once, the rival is slow off the line by this much (AUTHORED, set by playing it: a clean run wins, a bad one loses)
export const FIRST_WIN_EASE = 1.1;
export function easeFirstWin(rival, wins) { return rival && wins === 0 ? { ...rival, reaction: rival.reaction + FIRST_WIN_EASE } : rival; }
// 12-26 (the grader: a clumsy driver lost 6 of 6 to Marge; a child should win one of the first three; then: the bot won race 1, bought tyres worth 0.21 s and lost the next two).
// From the second race on the rival leaves when the player's last clean run says it should: it waits until the SAME driving, plus whatever the parts bought since then are
// worth (gainS, from the garage's own table), beats it by marginFor(wins, bought) s. "Last run" is a running figure (last.at: half the old figure, half the new run, both for the parts then owned), so one lucky win does not set the bar. That margin shrinks by FAIR.step with every win (0.30, 0.23, 0.16 ... down to -0.15 for a long-time winner: the same driving then no longer quite wins), and a race with a new part in it gets FAIR.buy more: a winning player
// meets a quicker rival, never a cliff, and a purchase is never a step back. It is never easier than its own start by more than FAIR.cap s, nor sharper than it by more than FAIR.sharpen s.
// `tuned` is set when the player won last time and its total time is quicker than the last time this rival ran by FAIR.tunedS: the page says so ("Marge tuned her car too"). AUTHORED, set by simulating
// a clumsy, an average and a good driver (rival_sim.mjs)
export const FAIR = { margin0: 0.30, step: 0.07, floor: -0.15, buy: 0.25, cap: 3.5, sharpen: 0.4, tunedS: 0.35, keep: 0.5 };   // keep: how much of the last time's weight goes into the running figure (a win is a good run: the next regresses)
export const FAIR_MARGIN = FAIR.margin0, FAIR_CAP = FAIR.cap;
export const marginFor = (wins, bought = false) => Math.max(FAIR.floor, FAIR.margin0 - FAIR.step * Math.max(0, wins | 0)) + (bought ? FAIR.buy : 0);   // a race with a new part in it gets FAIR.buy more: the money is felt
export function fairRival(rival, rivalSlip, last, wins, gainS = 0) {
  if (!rival || !rivalSlip) return rival;
  // 12-28 (review 3): RACE AGAIN hands the rival of the last race back in; its reaction is already what this function made of it. `own` is its start before any of that, kept on the object, so "never sharper than its own start by more than FAIR.sharpen" is measured from the same place every race
  const base = rival.own !== undefined ? rival.own : rival.reaction, own = rivalSlip.reaction_s + rivalSlip.quarter_s;
  let want = base;
  if (last && Number.isFinite(last.at)) {
    const expect = last.at - Math.max(0, Number.isFinite(gainS) ? gainS : 0), need = expect + marginFor(wins, gainS > 0) - own;
    want = Math.min(base + FAIR.cap, Math.max(base - FAIR.sharpen, need));
  }
  const total = own + want, before = last && last.rt && Number.isFinite(last.rt[rival.key]) ? last.rt[rival.key] : null;
  return { ...rival, own: base, reaction: want, tuned: before !== null && !!last.lw && total < before - FAIR.tunedS, expect: last && Number.isFinite(last.at) ? last.at - Math.max(0, Number.isFinite(gainS) ? gainS : 0) : undefined };
}
// a line for a moment ('stage', 'ahead', 'passed', 'win', 'lose', 'red', 'stall'), both cars named
export function rivalLine(rival, moment, playerKey, rnd = Math.random) {
  const pool = rival && rival.driver.lines[moment];
  if (!pool || !pool.length) throw new Error('rivals.js: ' + (rival ? rival.name : 'no rival') + ' has no line for "' + moment + '"');
  const pick = pool[Math.floor(rnd() * pool.length) % pool.length];
  return pick.replace(/\{mine\}/g, SHORT[rival.key]).replace(/\{yours\}/g, SHORT[playerKey] || 'car');
}
// who leads the run, by the cars' distances (m): 'player', 'rival' or null when level (within `tie` m), for the lead-change lines
export function leader(playerM, rivalM, tie = 0.5) {
  return Math.abs(playerM - rivalM) <= tie ? null : playerM > rivalM ? 'player' : 'rival';
}
