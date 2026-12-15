// Sound for the engine through Web Audio, which a phone allows once one tap has started it. It stands in for the <audio>
// element per sound that WebQuake used (engine/S.js calls clip() and then plays, pauses and rewinds the copies).
// SPDX-License-Identifier: GPL-2.0-only
(function () {
  let ac = null, gain = null, muted = false;
  const stats = {voices: 0, peak: 0};

  function buffer(wav) {
    const v = new DataView(wav), channels = v.getUint16(22, true), rate = v.getUint32(24, true), bits = v.getUint16(34, true);
    const frames = Math.floor(v.getUint32(40, true) / (channels * bits / 8));
    const out = ac.createBuffer(1, Math.max(1, frames), rate), d = out.getChannelData(0);
    for (let i = 0, p = 44; i < frames; i++, p += channels * bits / 8) {
      d[i] = bits === 8 ? (v.getUint8(p) - 128) / 128 : v.getInt16(p, true) / 32768;
      if (Math.abs(d[i]) > stats.peak) stats.peak = Math.abs(d[i]);
    }
    return out;
  }

  // loopStart (seconds) is set for the sounds that repeat: Web Audio loops those itself, so the engine's rewinding is ignored
  function voice(data, loopStart) {
    const loops = loopStart != null;
    let node = null, level = null, volume = 1, offset = 0, from = 0, until = 0;
    const playing = () => !!node && (loops || ac.currentTime < until);
    const stop = () => { if (node) { node.stop(); node.disconnect(); level.disconnect(); node = null; } };
    const start = () => {
      stop();
      node = ac.createBufferSource();
      node.buffer = data;
      level = ac.createGain();
      level.gain.value = volume;
      node.connect(level).connect(gain);
      if (loops) { node.loop = true; node.loopStart = loopStart; node.loopEnd = data.duration; }
      let at = Math.min(offset, Math.max(0, data.duration - 0.001));
      if (loops && offset >= data.duration) at = loopStart + (offset - loopStart) % Math.max(0.001, data.duration - loopStart);
      from = ac.currentTime - at;
      until = from + data.duration;
      node.start(0, at);
      stats.voices++;
    };
    return {
      get paused() { return !playing(); },
      get volume() { return volume; },
      set volume(x) { volume = x; if (level) level.gain.value = x; },
      get currentTime() { return playing() ? ac.currentTime - from : offset; },
      set currentTime(x) { if (!loops) { offset = x; if (node) start(); } },
      play() { if (!playing()) { start(); offset = 0; } return Promise.resolve(); },
      pause() { if (playing()) offset = ac.currentTime - from; stop(); },
    };
  }

  window.QuakeSound = {
    /** call inside the tap that starts the game */
    start() {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      ac = new Ctx();
      gain = ac.createGain();
      gain.connect(ac.destination);
      ac.resume();
    },
    clip(wav, loopStart) {
      if (!ac) return {cloneNode: () => ({paused: true, play() {}, pause() {}})};
      const data = buffer(wav);
      return {cloneNode: () => voice(data, loopStart)};
    },
    mute(on) { muted = on; if (gain) gain.gain.value = on ? 0 : 1; },
    suspend() { ac?.suspend(); },
    resume() { if (ac && ac.state !== 'running') ac.resume(); },
    state: () => ({audio: ac?.state || null, muted, ...stats}),
  };
})();
