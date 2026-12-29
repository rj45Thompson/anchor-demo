// Sound effects for the games on this site: named events with several recorded takes each.
// No dependencies. How to use it: audio/README.md. Clips and sfx.json are made by audio/tools/make_sfx.py.
//
//   import { Sound } from '../audio/sound.js';
//   const snd = new Sound(new URL('./sfx/', import.meta.url));
//   snd.play('cut');  snd.play('flayed.die', { at: [2, 1.5, -6] });  snd.loop('room', 'room.calm');
//
// Optional, all off unless asked for (12-28: what the private players of Void Titan and Tidewall do better; a game that uses none of it sounds exactly as before):
//   new Sound(base, { voiceLimit: 14, perTick: 3, retries: 2 })   at most 14 sounds at once (an event's "rank" in sfx.json says who is stolen first, the lowest), at most 3 new ones per animation frame;
//                                                                 failed downloads are tried again (0.4 s, 0.8 s, ...)
//   sfx.json  "classes": { "voice": { "trimDb": 3, "duck": { "hit": 0.6 }, "duckBack": 0.45 }, "hit": { "trimDb": -4.4 } }  and an event's  "class": "voice"
//                                                                 a class is a bus with its own trim; while a sound of a class plays, the classes named in "duck" drop to that fraction
//   snd.setOutput(0.8)                                            one last volume after the limiter (the final level; 1 = off)
//   snd.retry()                                                   try every failed sound file once more (the connection is back)

const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
const OAC = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
const rand = (a, b) => a + Math.random() * (b - a);
const xyz = (p) => (Array.isArray(p) ? p : [p.x, p.y, p.z]);

export class Sound {
  constructor(base, { manifest = 'sfx.json', volume = 0.9, reverb = 1.6, unlock = true, workers = 6, delay = 0, voiceLimit = 0, perTick = 0, retries = 0, output = 1 } = {}) {
    // silent in a background tab, back when the player returns (stays muted if muted: the master level is separate from the context state)
    // the tab being hidden and the GAME pausing are kept apart (12-25, review 100): coming back to the tab must not resume a sound the game itself paused
    this._onVis = () => { this._hidden = document.hidden; this._applySuspend(); };
    if (globalThis.document) document.addEventListener('visibilitychange', this._onVis);
    this.workers = workers; this.delay = delay; this.trim = 1; Sound.all.add(this);
    this.voiceLimit = voiceLimit; this.perTick = perTick; this.retries = retries; this.outLevel = output; this.voices = []; this.classes = {}; this.classBuses = {}; this._tick = { t: -1, n: 0 };
    this.base = String(base);
    this.volume = volume; this.reverbSeconds = reverb;
    this.events = {}; this.buffers = new Map(); this.failed = [];
    this.fired = {}; this.lastFile = {}; this.live = {}; this.bags = {};
    this.ctx = null; this.buses = {}; this.loops = {}; this.want = {};
    this.enabled = true; this.paused = false; this.timer = null;
    this.ready = this.load(manifest);
    if (unlock && globalThis.addEventListener) {
      const go = this._go = () => this.unlock();
      for (const t of ['pointerdown', 'touchstart', 'touchend', 'keydown', 'click']) addEventListener(t, go, { capture: true, passive: true });
    }
  }

  async load(manifest) {
    if (!AC) return false;
    try {
      const r = await this._fetch(manifest);
      if (!r.ok) throw new Error(r.status + ' ' + manifest);
      const man = await r.json(); this.events = man.events; this.classes = man.classes || {};
      if (typeof man.trimDb === 'number') this.trim = Math.pow(10, Math.max(-8, Math.min(8, man.trimDb)) / 20);   // per-game level trim so every game plays at one loudness
      this._level();
    } catch (e) { console.warn('sound:', e); this.failed.push(manifest); return false; }
    // decoding does not need the player to have touched anything, so it starts now
    let dec;
    try { dec = new OAC(1, 1, 32000); } catch { dec = new OAC(1, 1, 44100); }
    const files = [...new Set(Object.values(this.events).flatMap((e) => e.files))];
    this.total = files.length;
    if (this.delay) await new Promise((ok) => setTimeout(ok, this.delay));   // decoding competes with the first frames: let a game start first
    let i = 0;
    const worker = async () => {
      while (i < files.length) {
        const f = files[i++];
        try {
          const r = await this._fetch(f);
          if (!r.ok) throw new Error(r.status);
          const data = await r.arrayBuffer();
          this.buffers.set(f, await new Promise((ok, no) => dec.decodeAudioData(data, ok, no)));
        } catch (e) { console.warn('sound:', f, e); this.failed.push(f); }
      }
    };
    await Promise.all(Array.from({ length: this.workers }, worker));
    this._dec = dec;
    this._loops();
    return !this.failed.length;
  }

  // fetch with `retries` more tries (0.4 s, 0.8 s, ...) after a network error or a server error; a 404 is not retried
  async _fetch(file) {
    for (let i = 0; ; i++) {
      try { const r = await fetch(this.base + file); if (r.ok || r.status < 500 || i >= this.retries) return r; } catch (e) { if (i >= this.retries) throw e; }
      await new Promise((ok) => setTimeout(ok, 400 * (i + 1)));
    }
  }

  // Try every failed sound file once more (a failed manifest is not part of this: make a new Sound). Resolves true when nothing is left failed.
  async retry() {
    if (!this._dec) return false;
    const files = this.failed.filter((f) => !/\.json$/.test(f)); this.failed = this.failed.filter((f) => /\.json$/.test(f));
    for (const f of files) {
      try { const r = await this._fetch(f); if (!r.ok) throw new Error(r.status); const data = await r.arrayBuffer(); this.buffers.set(f, await new Promise((ok, no) => this._dec.decodeAudioData(data, ok, no))); } catch (e) { this.failed.push(f); }
    }
    this._loops();
    return !this.failed.length;
  }

  // Call from any touch, click or key (the constructor already listens). iPhone and Android only allow sound after one.
  unlock() {
    if (!AC || this.disposed) return;
    if (!this.ctx) this._build();
    const c = this.ctx;
    if (c.state !== 'running' && !this.paused && !document.hidden) {
      c.resume().catch(() => {});
      const s = c.createBufferSource();           // older iOS wants a sound started inside the gesture
      s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(0);
    }
  }

  _build() {
    const c = (this.ctx = new AC());
    this.master = c.createGain(); this._level();
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -10; comp.ratio.value = 6;
    this.meter = c.createAnalyser(); this.meter.fftSize = 2048;
    const lim = c.createDynamicsCompressor();   // brick-wall catch: many sounds at once must not clip the output
    lim.threshold.value = -2; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08;
    this.master.connect(comp); comp.connect(lim); lim.connect(this.meter); this.meter.connect(c.destination);
    this._lim = lim;
    if (this.outLevel !== 1) this.setOutput(this.outLevel);
    if (this.reverbSeconds > 0) {
      this.verb = c.createConvolver();
      const n = Math.floor(c.sampleRate * this.reverbSeconds), ir = c.createBuffer(2, n, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch);
        for (let k = 0; k < n; k++) d[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / n, 3.4);
      }
      this.verb.buffer = ir;
      this.verb.connect(this.master);
    }
    c.addEventListener('statechange', () => this._loops());
  }

  // One last volume, after the limiter (lim -> out -> meter). Only built when a game asks for something other than 1, so the default graph is unchanged.
  setOutput(v) {
    this.outLevel = Math.max(0, Math.min(2, +v || 0));
    const c = this.ctx; if (!c) return;
    if (!this.out) { if (this.outLevel === 1) return; this.out = c.createGain(); this._lim.disconnect(this.meter); this._lim.connect(this.out); this.out.connect(this.meter); }
    this.out.gain.setTargetAtTime(this.outLevel, c.currentTime, 0.05);
  }

  // Master level = the game's own volume x its loudness trim (sfx.json "trimDb") x the player's one setting for every game
  // (localStorage 'au.vol' 0..1 and 'au.muted' '1'; the old per-game 'muted' '1' is honoured too).
  _level() {
    if (!this.master) return;
    const off = !this.enabled || Sound.muted();
    this.master.gain.setTargetAtTime(off ? 0 : this.volume * this.trim * Sound.vol(), this.ctx.currentTime, 0.05);
  }
  // blocked storage (a sandboxed frame, some private modes) makes even touching localStorage throw: the setting then lives in memory for this page
  static _get(k) { try { return globalThis.localStorage?.getItem(k) ?? null; } catch { return Sound._mem[k] ?? null; } }
  static _put(k, v) { Sound._mem[k] = v; try { globalThis.localStorage?.setItem(k, v); } catch { /* kept in memory */ } }
  static vol() { const v = parseFloat(Sound._get('au.vol')); return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 1; }
  static muted() { return Sound._get('au.muted') === '1' || Sound._get('muted') === '1'; }
  static setVolume(v) { Sound._put('au.vol', String(v)); Sound.all.forEach((s) => s._level()); }
  static setMuted(m) { Sound._put('au.muted', m ? '1' : '0'); if (!m) Sound._put('muted', '0'); Sound.all.forEach((s) => s._level()); }

  bus(name = 'sfx') {
    if (!this.buses[name]) { const g = this.ctx.createGain(); g.connect(this.master); this.buses[name] = g; }
    return this.buses[name];
  }

  _take(name, ev) {
    let bag = this.bags[name];
    if (!bag || !bag.length) {
      bag = this.bags[name] = ev.files.slice().sort(() => Math.random() - 0.5);
      // never the same take twice in a row, including across a reshuffle
      if (bag.length > 1 && bag[bag.length - 1] === this.lastFile[name]) bag.unshift(bag.pop());
    }
    return (this.lastFile[name] = bag.pop());
  }

  // Play one take of an event. Options: at [x,y,z] or {x,y,z} for 3D, ref (metres of full volume),
  // gain (times the event's own), rate (times the event's own), delay (seconds).
  // Returns { file, duration, stop() }, or null if nothing could play.
  play(name, { at = null, ref = 1.6, gain = 1, rate = 1, delay = 0 } = {}) {
    const c = this.ctx, ev = this.events[name];
    if (!ev || !c || c.state !== 'running' || !this.enabled || this.disposed) return null;
    const file = this._take(name, ev), buf = this.buffers.get(file);
    if (!buf) return null;
    if (!this._voiceSlot(ev)) return null;
    const live = (this.live[name] ||= []);
    while (live.length >= (ev.max ?? 4)) live.shift().stop();
    const src = c.createBufferSource(), g = c.createGain();
    src.buffer = buf;
    const p = ev.pitch ?? 0.05;
    src.playbackRate.value = rate * (1 + rand(-p, p));
    g.gain.value = gain * (ev.gain ?? 1) * Math.pow(10, rand(-1, 1) * (ev.vol ?? 1.5) / 20);
    src.connect(g);
    let out = g;
    if (at) {
      const pan = c.createPanner(), [x, y, z] = xyz(at);
      pan.panningModel = 'equalpower'; pan.distanceModel = 'inverse'; pan.refDistance = ref; pan.rolloffFactor = 0.9;
      if (pan.positionX) { pan.positionX.value = x; pan.positionY.value = y; pan.positionZ.value = z; } else pan.setPosition(x, y, z);
      g.connect(pan); out = pan;
    }
    out.connect(ev.class && this.classes[ev.class] ? this._classBus(ev.class, ev.bus) : this.bus(ev.bus));
    if (ev.class && this.classes[ev.class]?.duck) this._classDuck(ev.class);
    if (ev.verb && this.verb) { const s = c.createGain(); s.gain.value = ev.verb; out.connect(s); s.connect(this.verb); }
    const h = {
      file, duration: buf.duration / src.playbackRate.value + delay, rank: ev.rank ?? 0,
      stop: () => { const i = live.indexOf(h); if (i >= 0) live.splice(i, 1); const j = this.voices.indexOf(h); if (j >= 0) this.voices.splice(j, 1); try { g.gain.setTargetAtTime(0, c.currentTime, 0.03); src.stop(c.currentTime + 0.15); } catch { /* already over */ } },
    };
    src.onended = () => { const i = live.indexOf(h); if (i >= 0) live.splice(i, 1); const j = this.voices.indexOf(h); if (j >= 0) this.voices.splice(j, 1); g.disconnect(); if (out !== g) out.disconnect(); };
    live.push(h); if (this.voiceLimit || this.perTick) this.voices.push(h);
    src.start(c.currentTime + delay);
    this.fired[name] = (this.fired[name] || 0) + 1;
    return h;
  }

  // Voice limit (Tidewall): false = this sound may not start. `perTick` new sounds per animation frame; `voiceLimit` sounds at once: the oldest of the lowest rank at or below the new one is stolen.
  _voiceSlot(ev) {
    if (!this.voiceLimit && !this.perTick) return true;
    const now = globalThis.performance ? performance.now() : Date.now(), rank = ev.rank ?? 0;
    if (this.perTick) { const k = this._tick; if (now - k.t > 16) { k.t = now; k.n = 0; } if (k.n >= this.perTick) return false; }
    if (this.voiceLimit && this.voices.length >= this.voiceLimit) {
      let w = -1;
      for (let i = 0; i < this.voices.length; i++) if (this.voices[i].rank <= rank && (w < 0 || this.voices[i].rank < this.voices[w].rank)) w = i;
      if (w < 0) return false;
      this.voices[w].stop();
    }
    if (this.perTick) this._tick.n++;
    return true;
  }

  // A class is a bus with its own trim (sfx.json "classes"): events with "class": "voice" play through it into their own bus.
  _classBus(cls, bus) {
    const k = cls + '>' + (bus || 'sfx');
    if (!this.classBuses[k]) { const g = this.ctx.createGain(); g.gain.value = Math.pow(10, (this.classes[cls].trimDb || 0) / 20); g.connect(this.bus(bus)); this.classBuses[k] = { g, base: g.gain.value, cls }; }
    return this.classBuses[k].g;
  }
  // while a sound of `cls` plays, the classes it names drop to the given fraction of their own level, then come back over duckBack seconds
  _classDuck(cls) {
    const c = this.ctx, spec = this.classes[cls], t = c.currentTime, back = spec.duckBack ?? 0.45;
    for (const b of Object.values(this.classBuses)) {
      const f = spec.duck[b.cls]; if (f == null) continue;
      b.g.gain.cancelScheduledValues(t); b.g.gain.setValueAtTime(b.g.gain.value, t); b.g.gain.linearRampToValueAtTime(b.base * f, t + 0.03); b.g.gain.linearRampToValueAtTime(b.base, t + 0.03 + back);
    }
  }

  // Put a looping event in a named slot ('room', 'music', 'engine'...). Whatever was in the slot fades out as the
  // new one fades in. null fades the slot out. The loop crossfades into itself, so there is no click at the seam.
  loop(slot, name, { fade = 2 } = {}) {
    if (this.disposed) return;
    this.want[slot] = { name, fade };
    this._loops();
  }

  _loops() {
    const c = this.ctx;
    if (!c || c.state !== 'running' || this.disposed) return;
    for (const [slot, w] of Object.entries(this.want)) {
      const cur = this.loops[slot];
      if (cur && cur.name === w.name) continue;
      const ev = w.name && this.events[w.name], buf = ev && this.buffers.get(ev.files[0]);
      if (w.name && !buf) continue;                  // not decoded yet: load() calls back in here
      const t = c.currentTime;
      if (cur) {
        cur.g.gain.cancelScheduledValues(t); cur.g.gain.setTargetAtTime(0, t, w.fade / 3);
        const old = cur;
        setTimeout(() => { old.srcs.forEach((s) => { try { s.stop(); } catch { /* over */ } }); old.g.disconnect(); }, w.fade * 1500 + 200);
        delete this.loops[slot];
      }
      if (!buf) continue;
      const g = c.createGain();
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(ev.gain ?? 1, t + w.fade);
      g.connect(this.bus(ev.bus || 'amb'));
      this.loops[slot] = { name: w.name, buf, g, srcs: [], next: t, first: true };
      this.fired[w.name] = (this.fired[w.name] || 0) + 1;
    }
    this._pump();
    if (!this.timer) this.timer = setInterval(() => this._pump(), 250);
  }

  _pump() {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    for (const l of Object.values(this.loops)) {
      const d = l.buf.duration, x = Math.min(2.5, d / 4);
      while (l.next < c.currentTime + 1) {
        const t = Math.max(l.next, c.currentTime), s = c.createBufferSource(), g = c.createGain();
        s.buffer = l.buf;
        const up = new Float32Array(33), down = new Float32Array(33);
        for (let k = 0; k < 33; k++) { up[k] = Math.sin(k / 32 * Math.PI / 2); down[k] = Math.cos(k / 32 * Math.PI / 2); }
        if (l.first) g.gain.value = 1; else g.gain.setValueCurveAtTime(up, t, x);
        g.gain.setValueCurveAtTime(down, t + d - x, x);
        s.connect(g); g.connect(l.g); s.start(t);
        s.onended = () => { g.disconnect(); const i = l.srcs.indexOf(s); if (i >= 0) l.srcs.splice(i, 1); };
        l.srcs.push(s);
        l.first = false;
        l.next = t + d - x;
      }
    }
  }

  // Turn a bus ('sfx', 'voice', 'amb', ...) down to `to` for `seconds`, then back up.
  duck(name, to, seconds) {
    if (!this.ctx) return;
    const g = this.bus(name).gain, t = this.ctx.currentTime;
    g.cancelScheduledValues(t); g.setTargetAtTime(to, t, 0.15); g.setTargetAtTime(1, t + seconds, 0.6);
  }

  // Where the player's ears are. Pass a three.js camera, every frame or so. Only needed if you use `at`.
  listen(camera) {
    const c = this.ctx;
    if (!c) return;
    const e = camera.matrixWorld.elements, L = c.listener;
    const v = [e[12], e[13], e[14], -e[8], -e[9], -e[10], e[4], e[5], e[6]];
    if (L.positionX) {
      const k = [L.positionX, L.positionY, L.positionZ, L.forwardX, L.forwardY, L.forwardZ, L.upX, L.upY, L.upZ];
      for (let i = 0; i < 9; i++) k[i].value = v[i];
    } else { L.setPosition(v[0], v[1], v[2]); L.setOrientation(...v.slice(3)); }
  }

  // Let go of everything (a game leaving to the hall, a level that made its own Sound): sounds stopped, loops stopped, the 250 ms timer and every listener removed,
  // the audio context closed. The object stays harmless: play() returns null, loop() does nothing. Safe to call twice.
  dispose() {
    if (this.disposed) return; this.disposed = true;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (globalThis.document && document.removeEventListener) document.removeEventListener('visibilitychange', this._onVis);
    if (this._go && globalThis.removeEventListener) for (const t of ['pointerdown', 'touchstart', 'touchend', 'keydown', 'click']) removeEventListener(t, this._go, { capture: true });
    for (const list of Object.values(this.live)) for (const h of list.slice()) h.stop();
    for (const l of Object.values(this.loops)) { l.srcs.forEach((x) => { try { x.stop(); } catch { /* over */ } }); try { l.g.disconnect(); } catch { /* gone */ } }
    this.loops = {}; this.want = {}; this.voices = []; this.classBuses = {}; this.buses = {};
    Sound.all.delete(this);
    const c = this.ctx; this.ctx = null; this.master = null;
    if (c && c.close) c.close().catch(() => {});
  }

  setEnabled(on) {
    this.enabled = on;
    this._level();
  }
  suspend(on) {   // the GAME's pause (menu, Esc, a game's own tab handler); the hidden tab is tracked separately
    this.paused = on; this._gamePaused = on;
    this._applySuspend();
  }
  _applySuspend() {
    if (!this.ctx) return;
    if (this._gamePaused || this._hidden) this.ctx.suspend().catch(() => {}); else this.ctx.resume().catch(() => {});
  }

  // For tests: context state, output level right now, what is loaded and what has played.
  probe() {
    let rms = 0;
    if (this.meter) {
      const d = new Float32Array(this.meter.fftSize);
      this.meter.getFloatTimeDomainData(d);
      for (const s of d) rms += s * s;
      rms = Math.sqrt(rms / d.length);
    }
    return { state: this.ctx ? this.ctx.state : 'none', rms, loaded: this.buffers.size, total: this.total || 0,
      failed: this.failed.slice(), fired: { ...this.fired }, loops: Object.fromEntries(Object.entries(this.loops).map(([k, l]) => [k, l.name])) };
  }
}
Sound.all = new Set(); Sound._mem = {};
if (globalThis.addEventListener) addEventListener('storage', () => Sound.all.forEach((s) => s._level()));

// 12-25: the shared switch (audio/mute.js) announces every change on the window; every Sound re-levels itself, so the speaker button / M key / any game's toggle reach the sound that is already playing
if (typeof addEventListener === 'function') addEventListener('au-mute', () => Sound.all.forEach((s) => s._level()));
