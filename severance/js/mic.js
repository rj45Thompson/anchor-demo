// The microphone. Loudness is measured here on the device. A few seconds of the last yell are kept in memory so the
// game can play them back; nothing is written anywhere and nothing is sent anywhere.
const CLIP_MAX = 3.2;

export class Mic {
  constructor(quietFor) {
    this.quietFor = quietFor;
    this.ctx = null; this.stream = null; this.level = 0; this.on = false;
    this.clip = null; this.chunks = null; this.tail = 0; this.muteUntil = 0; this.gen = 0;
  }

  async start() {
    if (this.on) return true;
    const gen = ++this.gen;   // stop() moves it on: an answer that arrives after the player has left must not switch the microphone on (review 12-25, MOVE-1)
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false }, video: false });
    } catch (e) {
      console.info('microphone off:', e && e.name);
      return false;
    }
    if (gen !== this.gen) { stream.getTracks().forEach((t) => t.stop()); return false; }
    this.stream = stream;
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = (this.ctx = new AC());
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const src = ctx.createMediaStreamSource(this.stream);
    const node = (this.node = ctx.createScriptProcessor(2048, 1, 1));
    const sink = ctx.createGain(); sink.gain.value = 0;
    node.onaudioprocess = (e) => this.hear(e.inputBuffer.getChannelData(0));
    src.connect(node); node.connect(sink); sink.connect(ctx.destination);
    this.on = true;
    return true;
  }

  hear(samples) {
    if (!this.ctx) return;   // one last callback can arrive after stop()
    let s = 0;
    for (let i = 0; i < samples.length; i++) s += samples[i] * samples[i];
    const db = 10 * Math.log10(s / samples.length + 1e-10);
    // -48 dB (a quiet room) is nothing; -8 dB (a scream at the phone) is everything
    const v = Math.max(0, Math.min(1, (db + 48) / 40));
    this.level += (v - this.level) * (v > this.level ? 0.6 : 0.18);
    const rate = this.ctx.sampleRate, silentGame = this.quietFor() > 0.9 && performance.now() > this.muteUntil;
    if (!this.chunks && silentGame && v > 0.5) { this.chunks = []; this.tail = 0; this.len = 0; }
    if (this.chunks) {
      if (!silentGame) { this.chunks = null; return; }          // the game spoke over it: not the player's voice
      this.chunks.push(new Float32Array(samples)); this.len += samples.length;
      this.tail = v < 0.3 ? this.tail + samples.length / rate : 0;
      if (this.tail > 0.5 || this.len > CLIP_MAX * rate) {
        if (this.len > 0.6 * rate) {
          const all = new Float32Array(this.len);
          let o = 0;
          for (const c of this.chunks) { all.set(c, o); o += c.length; }
          this.clip = { data: all, rate };
        }
        this.chunks = null;
      }
    }
  }

  // play the last thing they yelled, back at them, from further down. Returns false if there is nothing to play.
  repeat() {
    if (!this.on || !this.clip) return false;
    const ctx = this.ctx, { data, rate } = this.clip;
    const buf = ctx.createBuffer(1, data.length, rate);
    buf.copyToChannel(data, 0);
    const src = ctx.createBufferSource();
    src.buffer = buf; src.playbackRate.value = 0.7;
    const shaper = ctx.createWaveShaper(), curve = new Float32Array(512);
    for (let i = 0; i < 512; i++) { const x = i / 256 - 1; curve[i] = Math.tanh(x * 3.2); }
    shaper.curve = curve;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1700;
    const delay = ctx.createDelay(1); delay.delayTime.value = 0.23;
    const fb = ctx.createGain(); fb.gain.value = 0.42;
    const out = ctx.createGain(); out.gain.value = 0.9;
    src.connect(shaper); shaper.connect(lp); lp.connect(out);
    lp.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(out);
    out.connect(ctx.destination);
    src.start();
    this.muteUntil = performance.now() + data.length / rate / 0.7 * 1000 + 2500;
    this.clip = null;
    return true;
  }

  stop() {
    this.gen++;
    this.stream?.getTracks().forEach((t) => t.stop());
    if (this.node) { this.node.onaudioprocess = null; this.node.disconnect(); }
    this.ctx?.close().catch(() => {});
    this.stream = this.ctx = this.node = null;
    this.on = false; this.level = 0; this.clip = null; this.chunks = null;
  }
}
