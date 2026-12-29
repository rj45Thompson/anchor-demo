// The small rules that decide whether a tap on PLAY, a song, the wizard or Play again
// takes effect or is swallowed. They are plain functions of the `app` state, so a node
// test can run them without a page (tests/startrules.test.mjs).

// The player left the start (another song picked, Back): it lets go of every flag, so the
// next PLAY is not swallowed by `starting`, and the old wait stands down by its id.
export function abandonStart(app) {
  app.startId = (app.startId || 0) + 1;
  app.booting = 0;
  app.starting = false;
}
// A start's wait ends: it clears `starting` only when it is still the current start.
// Returns true while the start is still wanted.
export function endWait(app, id) {
  if (app.startId === id) app.starting = false;
  return app.startId === id;
}
// Song Road: loads can overlap (song A then B). Each takes a number; only the latest one
// may become the track, and none may once a song is running or being started.
export function beginRoadLoad(app) { return (app.roadLoad = (app.roadLoad || 0) + 1); }
export function roadLoadCurrent(app, n) { return n === app.roadLoad && !app.running && !app.booting; }
// Play again on the results screen: the phone seats may have timed out by then.
export function againAction(app, seatCount) { return app.demo ? "demo" : seatCount > 0 ? "song" : "solo"; }
// The wizard's last tap waits for the song to load, but gives up when the player went elsewhere.
export function wizardMayStart(app, screen) {
  return !(app.running || app.booting || app.pendingMode != null || (!!screen && screen !== "join"));
}
// The microphone and its analyser are kept for later songs only while the track is live.
export function micReusable(mic) {
  const t = mic && mic.analyser && mic.stream && mic.stream.getAudioTracks && mic.stream.getAudioTracks()[0];
  return !!(mic && mic.analyser && (!mic.stream || !mic.stream.getAudioTracks || (t && t.readyState === "live")));
}
