// The mining game's rules (game.js), no DOM: node minebot/minebot.test.mjs
import * as game from './game.js';
import {createWorld, step, STARTER, parseWords, WAVES, WAVE_LEN, FIRST_WAVE} from './game.js';
let bad = 0; const check = (ok, msg) => { if (!ok) { bad++; console.log('FAIL', msg); } };
const run = (rules, secs, seed = 1) => { const w = createWorld(seed); for (let t = 0; t < secs / 0.05 && !w.over; t++) step(w, rules); return w; };

const a = run(STARTER, 40), b = run(STARTER, 40);
check(a.money === b.money && a.drone.x === b.drone.x, 'the same seed and rules give the same run');
check(run(STARTER, 11).earned > 0, 'the starter rules earn money before the first pirates come');
check(run([], 60).earned === 0, 'an empty rule list earns nothing');
check(parseWords('').length === 0 && parseWords('blah blah').length === 0, 'words that mean nothing give no rules');

const words = parseWords('Mine ore. When my cargo is full, sell it. Run home when I am hurt, shoot pirates that are near, and build turrets when I can afford them.');
const show = words.map((r) => r.c + ':' + r.a).join(' ');
check(show === 'cargo_full:SELL hull_low:FLEE enemy_near:SHOOT can_build:BUILD always:MINE', 'plain words become rules, specific first: ' + show);
check(parseWords('repair when I am damaged').map((r) => r.c + r.a).join() === 'hull_lowREPAIR', 'repair when damaged');

// play-test 12-17: a sentence joined by "and" lost its second half, and programming it threw away the sell rule
const say2 = (t) => parseWords(t).map((r) => r.c + ':' + r.a).join(' ');
for (const [t, want] of [['shoot pirates and mine rocks', 'enemy_near:SHOOT always:MINE'], ['mine rocks and shoot pirates', 'enemy_near:SHOOT always:MINE'], ['mine and sell when full', 'cargo_full:SELL always:MINE'],
  ['shoot pirates and run home when I am hurt', 'enemy_near:SHOOT hull_low:FLEE'], ['shoot and kill pirates', 'enemy_near:SHOOT'], ['when I am hurt and a pirate is near, run', 'hull_low:FLEE']])
  check(say2(t) === want, t + ' -> ' + say2(t) + ', wanted ' + want);
const told = game.programRules(STARTER, parseWords('shoot pirates and mine rocks')).map((r) => r.c + ':' + r.a).join(' ');
check(told === 'enemy_near:SHOOT hull_low:REPAIR cargo_full:SELL always:MINE', 'rules the sentence does not mention stay: ' + told);
const GOOD = parseWords('build turrets when I can afford them. upgrade turrets when I can afford them. flee when hurt. repair when the base is hurt. repair when hurt. shoot pirates when near. sell when full. mine.');
const end = (r) => run(r, FIRST_WAVE + WAVE_LEN * WAVES + 60);
const naive = end(STARTER), smart = end(GOOD);
check(naive.over === 'lost', 'the starter rules lose to the pirates (the game needs reprogramming): ' + naive.over + ' wave ' + naive.wave);
check(smart.earned > naive.earned, 'a defended, repairing AI earns more: ' + Math.round(smart.earned) + ' vs ' + Math.round(naive.earned));
check(smart.over !== 'lost', 'a sensible AI holds the base: ' + smart.over + ' wave ' + smart.wave + ' base ' + Math.round(smart.base.hull));
// the second act (design review 12-16): waves 6 to 10 bring armour, and upgrading the turrets is the answer to it
const five = 'When my cargo is full, sell it. Run home when I am hurt, shoot pirates that are near, build turrets when I can afford them, ';
const wins = (text) => { let n = 0; for (let s = 1; s <= 24; s++) n += run(parseWords(text), FIRST_WAVE + WAVE_LEN * WAVES + 60, s).over === 'won'; return n; };
const plain = wins(five + 'mine ore.'), upg = wins(five + 'upgrade turrets when I can afford them, mine ore.');
check(parseWords('upgrade turrets when I can afford them').map((r) => r.c + ':' + r.a).join() === 'can_upgrade:UPGRADE', 'plain words teach the upgrade');
check(upg >= 22 && upg >= plain, 'after wave 4 a new rule matters: ' + plain + '/24 without the upgrade, ' + upg + '/24 with it');
// robot improvements: the player picks which open one it saves for; it is bought at the base when affordable; each changes the numbers
{
  const {save, openImprovements, IMPROVE, capOf, mineOf, speedOf} = game;
  const rules = [...parseWords('shoot pirates. mine rocks.'), {c: 'can_improve', a: 'IMPROVE'}, {c: 'cargo_full', a: 'SELL'}, {c: 'always', a: 'MINE'}];
  const w = createWorld(3);
  check(openImprovements(w).length === 0, 'nothing to improve before wave 3');
  w.wave = 3; check(openImprovements(w).join() === 'drill', 'the drill opens at wave 3');
  w.wave = 5; check(openImprovements(w).join() === 'drill,cargo', 'the cargo box opens at wave 5');
  check(save(w, 'tracks') === false && w.saving === null, 'a closed improvement cannot be picked');
  check(save(w, 'cargo') && w.saving === 'cargo', 'an open one can');
  w.money = 119; for (let i = 0; i < 200; i++) step(w, rules); check(!w.bot.cargo || w.money >= 0, 'no buying below the price');
  const w2 = createWorld(4); w2.wave = 5; save(w2, 'cargo'); w2.money = 500; w2.nextWave = 1e9; for (let i = 0; i < 400 && !w2.bot.cargo; i++) step(w2, rules);
  check(w2.bot.cargo && capOf(w2) === 28 && w2.money <= 500 - 120 + 40, 'the cargo box is fitted at the base and costs $120 (money ' + Math.floor(w2.money) + ')');
  check(mineOf(createWorld(1)) === 5.5 && speedOf(createWorld(1)) === 140, 'the plain robot is unchanged');
}
console.log(bad ? bad + ' failed' : 'ok', '| starter: wave', naive.wave, naive.over, '$' + Math.round(naive.earned), '| smart: wave', smart.wave, smart.over, '$' + Math.round(smart.earned), 'base', Math.round(smart.base.hull), 'turrets', smart.turrets.length, 'deaths', smart.deaths);
process.exit(bad ? 1 : 0);
