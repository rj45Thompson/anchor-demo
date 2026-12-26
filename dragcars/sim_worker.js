// sim_worker.js - runs strip_sims.js off the page's main thread (app.js startDragRun). Messages: { id, kind: 'player' | 'rival', a } -> { id, ok } or { id, err }
import * as Chaos from './chaos_vehicle.js';
import * as Drag from './drag.js';
import * as Replay from './drag_replay.js';
import { playerSims, rivalSims } from './strip_sims.js';
onmessage = (e) => {
  const { id, kind, a } = e.data;
  try { postMessage({ id, ok: kind === 'player' ? playerSims(Chaos, Drag, Replay, a) : rivalSims(Chaos, Drag, a) }); }
  catch (err) { postMessage({ id, err: String((err && err.stack) || err) }); }
};
