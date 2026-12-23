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
  tripo_muscle: { name: 'Big Lou', reaction: 0.55, lines: {
    stage: ['Two and a half tonnes of {mine} says your {yours} goes home second.', 'I have raced bigger and better than a {yours}.'],
    ahead: ['Out of the way, coming through!', 'Feel that? That is a big V8.'], passed: ['Hey! Who said you could pass?', 'Not for long, pal.'],
    win: ['The {mine} never loses. Remember that.', 'Ha! Like I said.'], lose: ['Lucky. The {mine} was just warming up.', 'Okay, you got me. This time.'],
    red: ['Jumped it! Nobody wins like that.'], stall: ['Ha! Need a push?'] } },
  tripo_hotrod: { name: 'Marge', reaction: 0.62, lines: {
    stage: ['Dear, my {mine} has been doing this since before your {yours} was a drawing.', 'Try to keep up with an old lady.'],
    ahead: ['Toodle-oo!', 'Manners, dear. Slow down.'], passed: ['Oh my.', 'Well, aren\'t you keen.'],
    win: ['Never underestimate a {mine}, sweetheart.', 'That was lovely. For me.'], lose: ['Well done, dear. Truly.', 'My {mine} and I will be back.'],
    red: ['Patience, dear. Wait for the green.'], stall: ['Oh dear. Clutch, sweetheart.'] } },
  tripo_muscle_red: { name: 'Dez', reaction: 0.44, lines: {
    stage: ['That {yours} will never beat my {mine}.', 'Hope you brought a tow strap for that {yours}.'],
    ahead: ['See ya!', 'Enjoy the view of my tail lights.'], passed: ['Oh, you want some?', 'No way.'],
    win: ['Told you. {mine} all day.', 'Go home and practise, {yours}.'], lose: ['Alright, alright. Rematch.', 'Fine. Respect.'],
    red: ['Easy! The tree was not done yet.'], stall: ['Stalled it? In a {yours}? Wow.'] } },
  tripo_hotrod_teal: { name: 'Priya', reaction: 0.38, lines: {
    stage: ['A teal {mine} is a fast {mine}. Your {yours} is still waking up.', 'I did the maths. You lose.'],
    ahead: ['Physics says bye.', 'Boost on!'], passed: ['Hm. Interesting.', 'Recalculating...'],
    win: ['As predicted. {mine} for the win.', 'Numbers do not lie.'], lose: ['Okay, that {yours} has something.', 'Noted. Next time.'],
    red: ['Your reaction time is negative. That is not good.'], stall: ['Stalled. My {mine} cannot even catch you.'] } },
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
