import assert from "node:assert/strict";
import * as r from "../js/startrules.js";

// 7: PLAY, then another song picked while "Setting up the stage...", then PLAY again.
{
  const app = { startId: 1, booting: 1, starting: true };
  const first = app.startId;
  r.abandonStart(app);                       // loadBundle for the other song
  assert.equal(app.starting, false, "the next PLAY is not swallowed by `starting`");
  const second = app.booting = app.startId = app.startId + 1; app.starting = true;   // the new PLAY waits
  assert.equal(r.endWait(app, first), false, "the old wait stands down");
  assert.equal(app.starting, true, "and does not clear the new start's flag");
  assert.equal(r.endWait(app, second), true);
  assert.equal(app.starting, false);
}
// 1: two song loads overlap; only the later (or only the last started) may become the track.
{
  const app = { running: false, booting: 0 };
  const a = r.beginRoadLoad(app), b = r.beginRoadLoad(app);
  assert.equal(r.roadLoadCurrent(app, a), false);
  assert.equal(r.roadLoadCurrent(app, b), true);
  app.running = true; assert.equal(r.roadLoadCurrent(app, b), false);
  app.running = false; app.booting = 3; assert.equal(r.roadLoadCurrent(app, b), false);
}
// 4: Play again after the phones went to sleep.
assert.equal(r.againAction({ demo: false }, 0), "solo");
assert.equal(r.againAction({ demo: false }, 2), "song");
assert.equal(r.againAction({ demo: true }, 0), "demo");
// 6: the wizard's last tap leaves when the player went elsewhere.
assert.equal(r.wizardMayStart({}, "join"), true);
assert.equal(r.wizardMayStart({}, undefined), true, "no screen set yet counts as the menu");
assert.equal(r.wizardMayStart({ running: true }, "join"), false);
assert.equal(r.wizardMayStart({ booting: 2 }, "join"), false);
assert.equal(r.wizardMayStart({ pendingMode: 0 }, "join"), false);
assert.equal(r.wizardMayStart({}, "results"), false);
// 5: a mic whose track ended is not reused.
const mic = (state) => ({ analyser: {}, stream: { getAudioTracks: () => [{ readyState: state }] } });
assert.equal(r.micReusable(mic("live")), true);
assert.equal(r.micReusable(mic("ended")), false);
assert.equal(r.micReusable({ analyser: null }), false);
console.log("startrules ok");
