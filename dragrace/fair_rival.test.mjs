// 12-26 (the grader: a clumsy driver lost 6 of 6 to Marge; a child should win one of the first three): rivals.js fairRival
import { fairRival, easeFirstWin, pickRival, FAIR_MARGIN, FAIR_CAP, DRIVERS } from '../dragcars/rivals.js';
import fs from 'node:fs';
let bad = 0; const check = (n, ok) => { console.log((ok ? 'ok   ' : 'FAIL ') + n); if (!ok) bad++; };
const slip = { reaction_s: 0.02, quarter_s: 11.9 };                        // a Marge-like house run
const marge = () => easeFirstWin({ key: 'tripo_hotrod', driver: DRIVERS.tripo_hotrod, name: 'Marge', reaction: 0.62 }, 0);   // race 1: the first-win ease already on
const beats = (at, r) => at < slip.reaction_s + r.reaction + slip.quarter_s;
const r1 = marge();
check('first race, no last run yet: nothing changes (the first-win ease stands)', fairRival(r1, slip, null, 0) === r1);
const clumsy = 14.8;
check('the clumsy driver loses race 1 (1.1 s ease is not enough for 14.8 s)', !beats(clumsy, r1));
const r2 = fairRival(r1, slip, { at: clumsy }, 0);
check('race 2: the same run again wins, by about ' + FAIR_MARGIN + ' s', beats(clumsy, r2) && Math.abs(slip.reaction_s + r2.reaction + slip.quarter_s - clumsy - FAIR_MARGIN) < 1e-9);
check('race 2: it is a fair start, not a gift: a run 0.5 s worse than the last one still loses', !beats(clumsy + 0.5, r2));
check('it never gets harder: a better last run leaves the rival alone', fairRival(r1, slip, { at: 11.0 }, 0) === r1);
const dreadful = fairRival(r1, slip, { at: 40 }, 0);
check('it never waits more than ' + FAIR_CAP + ' s later than it would have (a 40 s run does not make it sit for 25 s)', Math.abs(dreadful.reaction - (r1.reaction + FAIR_CAP)) < 1e-9);
check('after the first win the rival is itself again', fairRival(r1, slip, { at: clumsy }, 1) === r1);
check('a bad value in storage is ignored', fairRival(r1, slip, { at: NaN }, 0) === r1 && fairRival(r1, slip, {}, 0) === r1);
check('a rival that is not there stays not there', fairRival(null, slip, { at: 15 }, 0) === null);
// the page wires it: only the strip's own mode (not the story's chosen rival), only clean runs are remembered, and the text never says it
const app = fs.readFileSync(new URL('../dragcars/app.js', import.meta.url), 'utf8');
check('app.js: rivalRun asks fairRival only in ?drag=only without a story rival, from the last clean run and the saved wins', /ONLY\.on && !ONLY\.vs \? fairRival\(rival0, sims\.slip, readLastRun\(\), garageWins\(\)\)/.test(app));
check('app.js: a foul, an AUTO run, the bot, a test drive and a stall are not remembered as the last run', /if \(!s\.foul && !r\.selfDrive && !r\.bot && !\(r\.garage && r\.garage\.test\) && s\.quarter_s !== null && s\.reaction_s !== null\) \{ try \{ localStorage\.setItem\(LAST_RUN/.test(app));
check('rivals.js says nothing about it to the player', !/fair|ease/i.test(JSON.stringify(Object.values(DRIVERS).map((d) => d.lines))));
process.exit(bad ? 1 : 0);
