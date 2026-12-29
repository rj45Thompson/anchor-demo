// node kitgames/sumo/controls.test.mjs: two to four people on one touch screen: a finger belongs to the wrestler it lands on; one person alone pulls back anywhere
import assert from 'node:assert/strict'; import { read, bind, aim, humanSeats, PULL_PX } from './controls.js';
const at = [{ x: 100, y: 100, r: 40 }, { x: 300, y: 100, r: 40 }, { x: 200, y: 300, r: 40 }, { x: 400, y: 300, r: 40 }]; bind((k) => at[k]);
const state = { blobs: [0, 1, 2, 3].map(() => ({ alive: true, x: 0, y: 0 })) }; const mkIo = () => ({ keys: new Set(), pads: [], touches: new Map(), pointer: { x: 0, y: 0, down: false, pressed: false } });
const frame = (io, seats) => seats.map((s, k) => (s === 'human' ? read(k, io, state) : null));
const down = (io, id, x, y) => io.touches.set(id, { id, x, y, sx: x, sy: y }), move = (io, id, x, y) => { const t = io.touches.get(id); t.x = x; t.y = y; };
globalThis.__kit = { match: { seats: ['human', 'human', 'human', 'cpu'] } }; assert.equal(humanSeats(), 3);
{ // a finger that starts on BLUE's wrestler, pulled down 66 px and let go: BLUE flicks up; nobody else does
  const io = mkIo(), S = globalThis.__kit.match.seats; down(io, 1, 305, 95); frame(io, S); move(io, 1, 305, 161); frame(io, S); assert.ok(aim[1].pull && aim[0].pull === null && aim[2].pull === null, 'the pull belongs to seat 1');
  io.touches.delete(1); const o = frame(io, S); assert.ok(o[1]?.flick && Math.abs(o[1].flick.y + 66 / PULL_PX) < 1e-9 && o[0] === null && o[2] === null, 'BLUE flicks, nobody else: ' + JSON.stringify(o)); assert.equal(aim[1].pull, null); }
{ // two people at once, in opposite directions
  const io = mkIo(), S = globalThis.__kit.match.seats; down(io, 7, 100, 100); down(io, 8, 200, 300); frame(io, S); move(io, 7, 160, 100); move(io, 8, 200, 250); frame(io, S); io.touches.clear(); const o = frame(io, S);
  assert.ok(o[0].flick.x < 0 && Math.abs(o[0].flick.y) < 1e-9 && o[2].flick.y > 0 && o[1] === null, 'RED and GOLD each flick their own way: ' + JSON.stringify(o)); }
{ // a finger that starts on empty sand is nobody's; a second finger on a wrestler that is already pulled is ignored
  const io = mkIo(), S = globalThis.__kit.match.seats; down(io, 3, 700, 700); down(io, 4, 300, 100); down(io, 5, 310, 110); frame(io, S); move(io, 3, 700, 600); move(io, 4, 300, 180); move(io, 5, 310, 20); frame(io, S); io.touches.clear(); const o = frame(io, S);
  assert.ok(o[1] && o[1].flick.y < 0 && o[0] === null && o[2] === null, 'only the first finger on BLUE counts, the stray finger counts for nobody: ' + JSON.stringify(o)); }
{ // the page lost a finger (focus, a call): no flick comes out of it
  const io = mkIo(), S = globalThis.__kit.match.seats; down(io, 1, 100, 100); frame(io, S); move(io, 1, 100, 200); frame(io, S); io.pointer.cancelled = true; io.touches.clear(); const o = frame(io, S); assert.ok(o.every((x) => !x), 'no flick after a cancel'); io.pointer.cancelled = false; assert.ok(frame(io, S).every((x) => !x)); }
{ // a dead wrestler cannot be picked up; a finger on it belongs to nobody
  const io = mkIo(), S = globalThis.__kit.match.seats; state.blobs[1].alive = false; down(io, 1, 300, 100); frame(io, S); move(io, 1, 300, 200); frame(io, S); io.touches.clear(); assert.ok(frame(io, S).every((x) => !x)); state.blobs[1].alive = true; }
{ // one person alone: pull back anywhere, seat 0 (the old way)
  globalThis.__kit = { match: { seats: ['human', 'cpu', 'cpu'] } }; assert.equal(humanSeats(), 1); const io = mkIo(); io.pointer = { x: 500, y: 500, down: true, pressed: true }; read(0, io, state); io.pointer.pressed = false; io.pointer.y = 580; read(0, io, state); io.pointer.down = false; const r = read(0, io, state);
  assert.ok(r?.flick && r.flick.y < 0, 'a lone player flicks from a pull anywhere on screen: ' + JSON.stringify(r)); }
console.log('sumo controls ok');
