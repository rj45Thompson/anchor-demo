// Tidewall rules, headless: a bot team wins a short match, an idle team loses it, and the score counts.   node tidewall/tests/rules.test.mjs
import { GameRules, GameOptions, GameType, Battlefield, Difficulty, Campaign, GridModel, MapCheck, MatchModel, SeededRandom, CastleBot, Command } from '../core/index.js';
import { Phase } from '../core/match/Entities.js';
import { MapSource, CAMPAIGN_ISLANDS, campaignNames } from '../app/maps.js';

let bad = 0; const check = (ok, what) => { if (!ok) { bad++; console.log('FAIL', what); } else console.log('ok  ', what); };
const maps = new MapSource(GameRules.default());

function start(options, players, seed) {
  const names = campaignNames(CAMPAIGN_ISLANDS[0].name, CAMPAIGN_ISLANDS, Campaign.mapCount(options)), src = maps.forPlayers(players);
  const levels = { names, load: (name, rules, challenge) => MapCheck.loadChecked(src.byName(name), rules, challenge) };
  const first = GridModel.fromAscii(src.byName(MatchModel.firstMapName(options, names)));
  return MatchModel.startOn(first, options, players, seed, (key) => new SeededRandom(key), levels);
}
// play until the match ends or the tick budget runs out; bots = true: one CastleBot per seat; false: nobody touches anything
function play(m, bots, maxTicks) {
  const team = bots ? Array.from({ length: m.playerCount }, (_, s) => new CastleBot(s)) : [];
  const trace = { score: [m.teamScore] };
  for (let t = 0; t < maxTicks && !m.ended; t++) {
    const cmds = []; for (const b of team) for (const c of b.think(m, m.tick)) cmds.push(c);
    m.step(cmds);
    if (t % 600 === 0) trace.score.push(m.teamScore);
  }
  trace.score.push(m.teamScore); return trace;
}
const short = (extra = {}) => new GameOptions({ short: true, field: Battlefield.Recruit, level: Difficulty.Easy, ...extra });

// the short campaign is one round
{ const o = short(), t = Campaign.for(o, campaignNames(CAMPAIGN_ISLANDS[0].name, CAMPAIGN_ISLANDS, Campaign.mapCount(o)));
  check(!!t, 'a short match has a campaign table'); }

// WIN: some seed of a bot team beats the one short round (the rules can be won)
let won = null;
for (let seed = 1; seed <= 12 && !won; seed++) { const m = start(short(), 1, seed); const tr = play(m, true, 60 * 60 * 20); if (m.ended && m.phase === Phase.Victory) won = { seed, m, tr }; }
check(!!won, 'a bot team wins a short match (Victory) for some seed' + (won ? ' (seed ' + won.seed + ', round ' + won.m.round + ')' : ''));

// the win's jump in score is the campaign bonus, itemised so the results screen can explain it
if (won) { const b = won.m.finalBonus; check(!!b && b.total === b.completion + b.continues + b.difficulty && b.completion > 0, 'the final bonus is itemised: complete ' + (b && b.completion) + ' + spare lives ' + (b && b.continues) + ' + harder level ' + (b && b.difficulty));
  check(b && won.m.teamScore - b.total >= 0 && won.m.teamScore - b.total < b.completion, 'the score before the bonus is what was played: ' + (b && (won.m.teamScore - b.total))); }
// SCORE: a win leaves a positive team score, and the score only ever grows during a match
if (won) { check(won.m.teamScore > 0, 'the score counts: ' + won.m.teamScore + ' points after the win'); check(won.tr.score.every((s, i, a) => i === 0 || s >= a[i - 1]), 'the score never goes down: ' + won.tr.score.join(' > ')); }
{ const m = start(short({ field: Battlefield.Veteran }), 1, 3), r = GameRules.default(); check(m.teamScore === r.pointsVeteranStart && r.pointsVeteranStart > 0, 'a Veteran start carries its starting bonus: ' + m.teamScore); }

// LOSE: nobody builds a thing, the round is lost, and when the fate screen asks whether to go on the team gives up: GameOver, not Victory
{ const m = start(short(), 1, 2); m.noNewcomerRule = true; let asked = false, seq = 0;   // (the newcomer rule below lets rounds 1-2 go on without asking)
  for (let t = 0; t < 60 * 60 * 30 && !m.ended; t++) { const cmds = []; if (m.phase === Phase.Decide) { asked = true; cmds.push(Command.decide(0, ++seq, false, m.tick)); } m.step(cmds); }
  check(asked, 'an idle team loses its round and is asked whether to go on (Decide)');
  check(m.ended && m.phase === Phase.GameOver && m.lives === 0, 'giving up ends the match in GameOver with no lives: phase ' + m.phase + ', lives ' + m.lives); }

// a newcomer's first rounds: an idle team is never asked in rounds 1-2 and the first open ring costs one shield; it still loses in the end (the shields run out)
{ const m = start(short(), 1, 2); let asked = 0, firstLoss = null; for (let t = 0; t < 60 * 60 * 30 && !m.ended; t++) { const ph = m.phase; if (m.phase === Phase.Decide) { asked++; if (m.round <= 2) asked += 1000; } m.step(m.phase === Phase.Decide ? [Command.decide(0, 1, false, m.tick)] : []); if (firstLoss === null && m.lives < 3) firstLoss = { round: m.round, lives: m.lives }; }
  check(asked < 1000, 'rounds 1-2 never ask the fate question'); check(firstLoss && firstLoss.lives === 2, 'the first open ring costs exactly one shield: ' + JSON.stringify(firstLoss)); check(m.ended && m.phase === Phase.GameOver, 'an idle newcomer still loses in the end: phase ' + m.phase + ', round ' + m.round); }

// the same seed gives the same match
{ const a = start(short(), 1, 5), b = start(short(), 1, 5); play(a, true, 60 * 60 * 3); play(b, true, 60 * 60 * 3); check(a.teamScore === b.teamScore && a.tick === b.tick && a.phase === b.phase, 'the same seed plays the same match'); }

console.log(bad ? bad + ' failed' : 'all ok'); process.exit(bad ? 1 : 0);
