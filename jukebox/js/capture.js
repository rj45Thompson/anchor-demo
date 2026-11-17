// Hears a shared browser tab (UC-Y steps Y2 and Y3). Asks the browser for a tab's sound,
// keeps that tab quiet, plays its sound to the room LEAD seconds late, and feeds every
// sample, timed on the song clock, to live.js, which writes the chart in that time.
//
// The clock has audio.js's shape (context, now, start, stop), so the game runs a shared
// tab exactly as it runs a built-in song. now() is song time: sound the tab made at song
// time t comes out of the speakers when now() reaches t, which is when its gem is at the line.
import { LIVE, createCharter, feed } from "./live.js";

// What the browser is asked for: a tab (its picture is not used), and that tab's sound
// unprocessed, kept off the tab's own speakers while the game holds it back.
export const SHARE_OPTIONS = {
  video: { displaySurface: "browser" },
  audio: { suppressLocalAudioPlayback: true, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  preferCurrentTab: false,
  selfBrowserSurface: "exclude",
  surfaceSwitching: "include",
  systemAudio: "exclude",
};

// Asks for the tab. Throws with a reason a player can act on.
export async function shareTab(mediaDevices = globalThis.navigator && navigator.mediaDevices) {
  if (!mediaDevices || !mediaDevices.getDisplayMedia) {
    throw new Error("this browser cannot share a tab's sound; Chrome and Edge can");
  }
  const stream = await mediaDevices.getDisplayMedia(SHARE_OPTIONS);
  if (!stream.getAudioTracks().length) {
    for (const track of stream.getTracks()) track.stop();
    throw new Error('no sound came with the share. Pick the YouTube Music tab and tick "Also share tab audio"');
  }
  return stream;
}

export async function createLiveAudio(stream, { lead = LIVE.lead, onEnded } = {}) {
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) throw new Error("this browser has no Web Audio API");
  const ctx = new AC({ latencyHint: "interactive" });
  if (!ctx.audioWorklet) throw new Error("this browser has no audio worklets, so it cannot listen to a tab");
  await ctx.audioWorklet.addModule(new URL("./tap.worklet.js", import.meta.url));

  const source = ctx.createMediaStreamSource(stream);
  const delay = ctx.createDelay(lead + 1);
  delay.delayTime.value = lead;
  source.connect(delay).connect(ctx.destination);
  // The tap needs a path to the output to be run; a silent one.
  const tap = new AudioWorkletNode(ctx, "tap", { numberOfInputs: 1, numberOfOutputs: 1 });
  const mute = ctx.createGain();
  mute.gain.value = 0;
  source.connect(tap).connect(mute).connect(ctx.destination);

  const charter = createCharter(ctx.sampleRate);
  let startedAt = null;            // ctx time of song time 0
  let gaps = 0;                    // samples the tap skipped, which the chart cannot see
  let expected = null;
  tap.port.onmessage = (e) => {
    if (startedAt === null) return;
    const { frame, samples } = e.data;
    if (expected !== null && frame !== expected) gaps += Math.abs(frame - expected);
    expected = frame + samples.length;
    feed(charter, samples, frame / ctx.sampleRate - startedAt);
  };
  const track = stream.getAudioTracks()[0];
  const ended = () => { if (onEnded) onEnded(); };
  track.addEventListener("ended", ended);

  return {
    charter, lead,
    get context() { return ctx; },
    get gaps() { return gaps; },
    now() { return startedAt === null ? 0 : ctx.currentTime - startedAt - lead; },
    // The song starts now: the room hears it LEAD seconds from here, which is the count-in.
    async start() {
      await ctx.resume();
      startedAt = ctx.currentTime;
    },
    stop() {
      tap.port.onmessage = null;
      track.removeEventListener("ended", ended);
      try { source.disconnect(); } catch { /* already disconnected */ }
      for (const t of stream.getTracks()) t.stop();
      startedAt = null;
      ctx.close().catch(() => {});
    },
  };
}
