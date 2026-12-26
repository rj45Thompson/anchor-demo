// Review 103 (DRAG-3): a controller's A starts the race and runs the next one, X fires the nitrous. Edges only: a button held through a new race is not a press.
import {stage, drive, line, env, frame, pads, Garage} from './drag_page.mjs';
const frames = (n) => { for (let i = 0; i < n; i++) frame(60); };
const up = () => ({pressed: false, value: 0}), pad = {connected: true, id: 'Xbox', mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({length: 17}, up)};
pads.push(pad);
const hold = (b) => { pad.buttons[b] = {pressed: true, value: 1}; }, let_go = (b) => { pad.buttons[b] = up(); };
const tap = (b, f = 6) => { hold(b); frames(f); let_go(b); frames(4); };
// START
let r = stage(undefined, {test: true, upg: {...Garage.emptyUpg(), nitrous: 1}});
for (const b of [1, 3, 4, 5, 8, 9]) tap(b, 3);
line(!r.armed, `controller: B, Y, bumpers, select and start leave the staged car staged: armed ${r.armed}`);
tap(0);
line(r.armed, `controller: A starts the race: armed ${r.armed}`);
// X in the run
for (let i = 0; i < 600 && r.run.green === null; i++) frames(1); hold(7); frames(60);
line(!r.nos.used, `control: before X the nitrous is not used: ${r.nos.used}`);
tap(2, 3);
line(r.nos.used, `controller: X fires the nitrous: used ${r.nos.used}`);
let_go(7);
// RACE AGAIN
r = stage(); env.starts.length = 0; env.race = r; drive(r, {until: (x) => x.over === 'slip'});
line(r.over === 'slip', `a run to the slip: ${r.over}`);
tap(0);
line(env.starts.length === 1, `controller: A on the slip runs the next race: starts ${env.starts.length}`);
// A held through the new race is not a press: stage again, hold A from before, nothing starts
r = stage(); hold(0); frames(30);
line(r.armed, 'a fresh press of A starts (control)');
r = stage(); frames(30);
line(!r.armed, `A still held when the new race stages: not armed by the old press: armed ${r.armed}`);
let_go(0); frames(4); tap(0);
line(r.armed, `...and let go then pressed again: armed ${r.armed}`);
process.exit(process.exitCode || 0);
