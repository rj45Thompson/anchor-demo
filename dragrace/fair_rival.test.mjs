// 12-26 (the grader + the lobby): rivals.js fairRival, the "tuned" word, the holeshot wordings, and the page's wiring of them
import { fairRival, easeFirstWin, pickRival, marginFor, FAIR, DRIVERS } from '../dragcars/rivals.js';
import { HOLESHOT_WON, HOLESHOT_LOST, verdictWords } from '../dragcars/drag_fx.js';
import fs from 'node:fs';
let bad = 0; const check = (n, ok) => { console.log((ok ? 'ok   ' : 'FAIL ') + n); if (!ok) bad++; };
const slip = { reaction_s: 0.4167, quarter_s: 11.725 };                       // Marge's house run on the strip (measured in the page's harness)
const marge = (wins) => easeFirstWin({ key: 'tripo_hotrod', driver: DRIVERS.tripo_hotrod, name: 'Marge', reaction: 0.62 }, wins);
const total = (r) => slip.reaction_s + r.reaction + slip.quarter_s;
const r1 = marge(0);
check('first race, nothing known: the first-win ease stands', fairRival(r1, slip, null, 0).reaction === r1.reaction && !fairRival(r1, slip, null, 0).tuned);
check('the margin shrinks with the wins and stops at ' + FAIR.floor + ': ' + [0, 1, 2, 4, 9].map((w) => marginFor(w).toFixed(2)).join(' '), marginFor(0) === FAIR.margin0 && marginFor(1) < marginFor(0) && marginFor(99) === FAIR.floor);
check('a race with a new part gets ' + FAIR.buy + ' s more', Math.abs(marginFor(2, true) - marginFor(2) - FAIR.buy) < 1e-9);
// the clumsy driver (14.8 s) loses race 1, the same run again wins race 2 by the margin
const clumsy = 14.8, last2 = { at: clumsy, rt: {}, lw: false };
check('the clumsy driver loses race 1', clumsy >= total(r1) - 0.0 && clumsy > total(r1));
const r2 = fairRival(r1, slip, last2, 0);
check('race 2: the same run again wins by about the margin', clumsy < total(r2) && Math.abs(total(r2) - clumsy - marginFor(0)) < 1e-9);
check('race 2: a run 0.5 s worse still loses (a fair start, not a gift)', clumsy + 0.5 > total(r2));
// the bot of the lobby: won race 1 on the ease (13.37 s), bought tyres worth 0.21 s, lost the next two. Now the same driving plus the tyres wins
const bot = 13.37, tyres = 0.21, last = { at: bot, rt: { tripo_hotrod: total(r1) }, lw: true }, r3 = fairRival(marge(1), slip, last, 1, tyres);
check('after a win and a purchase the same driving wins (bot: ' + bot + ' s, tyres ' + tyres + ' s): the rival\'s ' + total(r3).toFixed(2) + ' s vs ' + (bot - tyres).toFixed(2) + ' s', bot - tyres < total(r3) && Math.abs(total(r3) - (bot - tyres) - marginFor(1, true)) < 1e-9);
check('...and without the purchase the margin is only ' + marginFor(1).toFixed(2) + ' s', Math.abs(total(fairRival(marge(1), slip, last, 1, 0)) - bot - marginFor(1)) < 1e-9);
// it only moves within bounds
check('a much better last run: the rival sharpens by at most ' + FAIR.sharpen + ' s', Math.abs(fairRival(marge(2), slip, { at: 9, rt: {} }, 2).reaction - (marge(2).reaction - FAIR.sharpen)) < 1e-9);
check('a dreadful run: it waits at most ' + FAIR.cap + ' s longer than it would have', Math.abs(fairRival(r1, slip, { at: 40, rt: {} }, 0).reaction - (r1.reaction + FAIR.cap)) < 1e-9);
check('bad values in storage are ignored', fairRival(r1, slip, { at: NaN }, 0).reaction === r1.reaction && fairRival(r1, slip, {}, 0).reaction === r1.reaction && fairRival(r1, slip, { at: 13 }, 0, NaN).reaction > 0);
check('a rival that is not there stays not there', fairRival(null, slip, { at: 15 }, 0) === null);
// "Marge tuned her car too": only after a win, only when she is clearly quicker than last time she ran
const was = total(r1), quick = fairRival(marge(2), slip, { at: 11.0, rt: { tripo_hotrod: was }, lw: true }, 2);
check('tuned: a win, then a rival ' + (was - total(quick)).toFixed(2) + ' s quicker than her last race says so', quick.tuned === true);
check('not tuned after a loss, nor when she is about the same', !fairRival(marge(2), slip, { at: 11.0, rt: { tripo_hotrod: was }, lw: false }, 2).tuned && !fairRival(r1, slip, { at: bot, rt: { tripo_hotrod: total(r1) }, lw: true }, 0).tuned);
// 12-28 (review 3): RACE AGAIN gives the rival back to fairRival: the rival of the last race, already changed. Six rematches against a player who dominates must not walk its start to before the green
{ let r = marge(2), last = { at: 9, rt: {}, lw: true }; const first = r.reaction; let lowest = Infinity;
  for (let n = 0; n < 6; n++) { r = fairRival(r, slip, last, 2); lowest = Math.min(lowest, r.reaction); }
  check('rematch x6 with a dominant player: the start stays within ' + FAIR.sharpen + ' s of its own (' + first.toFixed(2) + ' -> ' + r.reaction.toFixed(2) + ', lowest ' + lowest.toFixed(2) + ')', Math.abs(r.reaction - (first - FAIR.sharpen)) < 1e-9 && lowest >= first - FAIR.sharpen - 1e-9);
  check('rematch: the same inputs give the same rival every time (fairRival is stable under its own output)', fairRival(r, slip, last, 2).reaction === r.reaction && r.own === first);
  check('the rival never leaves before the green with 0.4 s human reaction and a rematch chain (reaction stays > 0)', r.reaction > 0); }
// the holeshot: four wordings each way, one per margin, and every one names the right things
check('holeshot: ' + HOLESHOT_WON.length + ' wordings for a win and ' + HOLESHOT_LOST.length + ' for a loss, all different', HOLESHOT_WON.length >= 3 && HOLESHOT_LOST.length >= 3 && new Set(HOLESHOT_WON).size === HOLESHOT_WON.length && new Set(HOLESHOT_LOST).size === HOLESHOT_LOST.length);
const seen = (kind, list) => new Set(list.map((_, i) => verdictWords({ kind, margin_s: 0.101 + i * 0.001, holeshot: true, et: 12 }, 'Marge').note));
check('holeshot: margins 0.101..0.104 give four different notes, a win and a loss', seen('win', HOLESHOT_WON).size === HOLESHOT_WON.length && seen('lose', HOLESHOT_LOST).size === HOLESHOT_LOST.length);
check('holeshot: no wording keeps a {rival} placeholder', [...seen('win', HOLESHOT_WON), ...seen('lose', HOLESHOT_LOST)].every((t) => !t.includes('{')));
check('holeshot: no note when it was no holeshot', verdictWords({ kind: 'win', margin_s: 0.2, holeshot: false, et: 12 }, 'Marge').note === '' && verdictWords({ kind: 'lose', margin_s: 0.2, holeshot: false, et: 12 }, 'Marge').note === '');
// the page wires it
const app = fs.readFileSync(new URL('../dragcars/app.js', import.meta.url), 'utf8');
check('app.js: rivalRun asks fairRival only in ?drag=only without a story rival, with the last figure, the saved wins and what the new parts are worth', /ONLY\.on && !ONLY\.vs \? fairRival\(rival0, sims\.slip, readLastRun\(\), garageWins\(\), freshGainS\(playerKey\)\)/.test(app));
check('app.js: the running figure keeps half the expectation and half the run; a foul, AUTO, the bot, a test drive or a stall is not a clean run', /FAIR_KEEP \* exp \+ \(1 - FAIR_KEEP\) \* tot/.test(app) && /clean = !s\.foul && !r\.selfDrive && !r\.bot && !\(r\.garage && r\.garage\.test\) && s\.quarter_s !== null && s\.reaction_s !== null/.test(app));
check('app.js: the stage line says "<name> tuned <her/his> <car> too." for a tuned rival', /moment === 'stage' && o\.rival\.tuned \? o\.rival\.name \+ ' tuned ' \+ o\.rival\.driver\.pron/.test(app) && DRIVERS.tripo_hotrod.pron === 'her' && DRIVERS.tripo_muscle.pron === 'his');
check('the rival\'s own lines say nothing about easing', !/fair|ease|handicap/i.test(JSON.stringify(Object.values(DRIVERS).map((d) => d.lines))));
process.exit(bad ? 1 : 0);
