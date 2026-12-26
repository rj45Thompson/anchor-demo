// 12-26 (the grader: "You shifted too early 7 times" in all three races): the tip, said three ways, the moment shown large, and AUTO SHIFT on offer
import {stage, drive, line, env, frame, key, keyUp, fns, doc, LS} from './drag_page.mjs';
const early = (n, rpm = 5200, best = 6400) => Array.from({length: n}, (_, i) => ({from: 1 + (i % 3), rpm, best, grade: 'EARLY'}));
const lose = () => { const was = LS['hoc.drag.tip'], r = stage(); drive(r, {until: (x) => x.over}); if (was === undefined) delete LS['hoc.drag.tip']; else LS['hoc.drag.tip'] = was; r.tipKind = r.tipTimes = undefined; r.run.shifts = early(7); r.opp.rival.reaction = -4; return r; };   // drive() shows the slip once itself: that one is undone, the tip is counted once per race as in the game   // a run the rival wins, seven early shifts on it
const html = (r) => { const s = env.Drag.slip(r.run); return fns.verdictHTML(r, s); };
let r1 = lose(), h1 = html(r1);
const t1 = (/class="why">([^<]*)/.exec(h1) || [])[1] || '';
line(/^You shifted too early 7 times\. Wait until the lights/.test(t1), `1st time: the old tip: "${t1}"`);
line(!/dautosh/.test(h1) && !env.tipCueOn(), '1st time: no AUTO SHIFT button, no cue for the next race');
let r2 = lose(), h2 = html(r2);
const t2 = (/class="why">([^<]*)/.exec(h2) || [])[1] || '';
line(/too early 7 times again, about 1200 rpm before the point\. In 1st the right moment is 6400 rpm; the next race shows it big\./.test(t2), `2nd time: how far and where: "${t2}"`);
line(!/dautosh/.test(h2) && env.tipCueOn(), '2nd time: the cue is on for the next race, no AUTO SHIFT yet');
let r3 = lose(), h3 = html(r3);
line(/dautosh">TURN ON AUTO SHIFT/.test(h3) && /about 1200 rpm/.test(h3), '3rd time: the same numbers and AUTO SHIFT on offer');
const w = stage(undefined, {}, 1.75); drive(w, {until: (x) => x.over}); html(w);
line(!env.tipCueOn() && JSON.parse(LS['hoc.drag.tip'] || 'null') === null, 'a win starts the tips again: cue off, count cleared');
// the cue at the next race's first shift
LS['hoc.drag.tip'] = JSON.stringify({k: 'early', n: 2});
const c = stage(); c.cue = env.tipCueOn(); fns.armDrag(); let seen = [], gas = false;
for (let i = 0; i < 60 * 40 && !c.run.shifts.length && !c.run.done; i++) { frame(60); if (!gas && c.run.green !== null && c.run.t >= c.run.green + .2) { key('KeyW'); gas = true; } const e = doc.querySelector('#dcue'); if (!e.hidden && seen[seen.length - 1] !== e.textContent) seen.push(e.textContent); if (gas && c.v.trans.engineRPM >= c.pts[0] + 120) break; }
keyUp('KeyW');
line(seen.length >= 2 && /^SHIFT AT [\d,]+ RPM$/.test(seen[0]) && seen[seen.length - 1] === 'SHIFT NOW', `the first shift of the next race: the moment large, then NOW: ${JSON.stringify(seen)}`);
line(seen[0] === 'SHIFT AT ' + (Math.round(c.pts[0] / 10) * 10).toLocaleString('en-US') + ' RPM', 'the number is the car\'s own shift point for 1st: ' + seen[0]);
// AUTO SHIFT: the gas is yours, the car shifts on the points, no kick, no best
for (const k of Object.keys(LS)) if (/hoc\.drag\.best/.test(k)) delete LS[k];
const a = stage(undefined, {}, 1.75); a.autoShift = true; fns.armDrag(); gas = false;
for (let i = 0; i < 60 * 60 && !a.run.done; i++) { frame(60); if (!gas && a.run.green !== null && a.run.t >= a.run.green + .2) { key('KeyW'); gas = true; } if (a.shiftKick) { a.sawKick = true; } }
keyUp('KeyW');
line(a.run.done && a.run.shifts.length >= 2 && a.run.shifts.every((x) => x.grade === 'PERFECT' || x.grade === 'GOOD'), `AUTO SHIFT: ${a.run.shifts.length} shifts on the points with no E pressed: ${a.run.shifts.map((x) => x.grade).join(' ')}`);
line(!a.sawKick, 'AUTO SHIFT: no shift kick');
const ah = html(a); frame(60);
line(LS['hoc.drag.best.tripo_muscle'] === undefined && !/class="pb/.test(ah) && /AUTO SHIFT was on/.test(ah), 'AUTO SHIFT: no best saved, no NEW BEST line, the slip says so');
process.exit(process.exitCode || 0);
