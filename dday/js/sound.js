// D-Day's sound. Engines, guns, strikes, flak and the ambience are recordings (sound/, sources in CREDITS.md and sound/CREDITS.md):
// one-shots in several takes from sound/sfx.json, loops from sound/loops.json. Only the march, the bomb whistle and the dread are synthesised.
// the whole game's loudness, the last thing before the speaker (js/voice.js uses it too): 20 s of steady firing measured -20.9, the arcade's games sit at -28 (window -29.5 to -26)
export const HOUSE = 0.5;
// a browser that shuts site storage throws at the mere mention of it
const storage = () => { try { return globalThis.localStorage; } catch { return null; } };
export function makeSound(after = Promise.resolve(), store = storage()) {
  let ctx = null, gate = null, master, sfx, amb, music, engines, noise, analyser, scene = 'off', muted = false, nextBar = 0, bar = 0, timer = 0;
  // trimmed 6 dB (audio review: play peaked at -2.5 dBFS, RMS -20 dB, against a -26 dB target across the arcade)
  const STEPS = [['quiet', 0.175], ['normal', 0.45], ['loud', 0.68]];
  let step = 1, dread = null, wasThunder = false, muffle = null, engineSrc = null;
  try {
    muted = store.getItem('dday.muted') === '1';
    const s = STEPS.findIndex(([n]) => n === store.getItem('dday.volume'));
    if (s >= 0) step = s;
  } catch { /* storage is shut: sound starts on, at normal */ }
  if (window.__auMute) muted = window.__auMute.muted();   // 12-25: the shared switch is the truth at start (audio/mute.js)
  let onMute = () => {};
  const gainNow = () => (muted ? 0 : STEPS[step][1]);
  const stats = {gun: 0, flak: 0, boom: 0, radio: 0, hit: 0, hurt: 0, bars: 0, clips: 0, jam: {}};
  const clips = {};
  // recorded takes and loops: fetched with the page, decoded once there is a context
  const url = (f) => new URL(`../sound/${f}`, import.meta.url);
  const get = (f) => fetch(url(f)).then((r) => { if (!r.ok) throw new Error(f + ' ' + r.status); return r; });
  const failed = [], buffers = {}, events = {}, loops = {}, live = {}, last = {};
  let loopMan = null, total = 0, lastPan = 0, rainAt = -1;
  const fetched = after.then(() => Promise.all([get('sfx.json').then((r) => r.json()), get('loops.json').then((r) => r.json())])).then(([m, l]) => {
    Object.assign(events, m.events); loopMan = l;
    const files = [...Object.values(m.events).flatMap((e) => e.files), ...Object.values(l.loops).map((x) => x.file)];
    total = files.length;
    return files.map((f) => [f, get(f).then((r) => r.arrayBuffer()).catch((e) => { failed.push(f); console.error('D-Day sound', e); return null; })]);
  }).catch((e) => { failed.push('manifest'); console.error('D-Day sound', e); return []; });
  // what each loop is turned up to while flying; the rest is set by tick()
  const BED = {wind: 0.55, hiss: 0.6, rattle: 0.22, flak: 0, guns: 0, rain: 0};
  function startLoop(name) {
    const l = loopMan.loops[name], s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = buffers[l.file]; s.loop = true; s.loopStart = loopMan.pad * 0.6; s.loopEnd = s.loopStart + l.seconds;
    g.gain.value = name === 'engine' ? 1 : 0;
    s.connect(g); g.connect(name === 'engine' ? engines : name === 'guns' ? sfx : amb); s.start(0, s.loopStart);
    loops[name] = g;
    if (name === 'engine') engineSrc = s;
    if (scene === 'fly' && BED[name]) g.gain.setTargetAtTime(BED[name], ctx.currentTime, 0.6);
  }
  function loadTakes() {
    fetched.then((list) => {
      for (const [f, data] of list) data.then((b) => b && ctx.decodeAudioData(b)).then((b) => {
        if (!b) return;
        buffers[f] = b;
        const name = Object.keys(loopMan.loops).find((k) => loopMan.loops[k].file === f);
        if (name) startLoop(name);
      }).catch((e) => { failed.push(f); console.error('D-Day sound ' + f + ' did not decode', e); });
    });
  }
  // one take of a recorded event: never the same twice running, pitch and level a little different each time
  function take(name, {gain = 1, pan = 0, delay = 0, lowpass = 0, rate = 1} = {}) {
    const ev = events[name];
    if (!ev) return;
    let i = Math.floor(Math.random() * ev.files.length);
    if (i === last[name]) i = (i + 1) % ev.files.length;
    last[name] = i;
    const buf = buffers[ev.files[i]];
    if (!buf) return;
    const playing = (live[name] ||= []);
    while (playing.length >= (ev.max ?? 4)) { try { playing.shift().stop(); } catch { /* already over */ } }
    stats.clips++;
    const s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * (ev.pitch ?? 0.05));
    const g = ctx.createGain(); g.gain.value = gain * 10 ** ((Math.random() * 2 - 1) * 1.5 / 20);
    s.connect(g);
    let out = g;
    if (lowpass) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lowpass; out.connect(f); out = f; }
    if (pan) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-0.85, Math.min(0.85, pan)); out.connect(p); out = p; }
    out.connect(sfx);
    s.onended = () => { const k = playing.indexOf(s); if (k >= 0) playing.splice(k, 1); out.disconnect(); };
    playing.push(s);
    s.start(ctx.currentTime + delay);
  }
  let hitAt = 0, strikeIn = 0.15;
  function strikes(pan, n, delay = 0) {
    stats.hurt++; lastPan = pan;
    take('thump', {gain: 0.85, pan: pan * 0.5, delay});
    for (let i = 0; i < n; i++) take('hurt', {gain: i ? 0.6 : 0.85, pan: pan + (Math.random() - 0.5) * 0.3, delay: delay + i * (0.06 + Math.random() * 0.07)});
  }
  function loadClips() {
    for (const n of ['bombBlast-1', 'bombBlast-2', 'bombBlast-3', 'bigBombBlast'])
      fetch(new URL(`../sound/${n}.ogg`, import.meta.url)).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then((b) => ctx.decodeAudioData(b)).then((b) => { clips[n] = b; }).catch((e) => console.error('D-Day sound ' + n + ' did not load', e));
  }
  // the jam's gearbox: recordings (CREDITS.md). [file, gain, rate]
  const JAM = {clutch: [['clutch', 0.7, 0.85]], gate: [['gate', 0.5, 0.8]], out: [['out', 0.9, 0.82]], in: [['in', 1, 0.8]],
    grind: [['grind', 1.1, 0.72]], clack: [['in', 1.25, 0.6], ['out', 0.8, 0.55]], dead: [['gate', 0.8, 0.5], ['clutch', 0.6, 0.6]]};
  const jamBufs = {}; let steamed = null, steamAt = 0;
  function loadJam() {
    for (const n of new Set(Object.values(JAM).flat().map((x) => x[0])))
      fetch(url(`jam-${n}.mp3`)).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then((b) => ctx.decodeAudioData(b)).then((b) => { jamBufs[n] = b; }).catch((e) => console.error('D-Day sound jam-' + n + ' did not load', e));
  }
  function blast(t, gain, muffle, name) {
    const buf = clips[name || 'bombBlast-' + (1 + Math.floor(Math.random() * 3))];
    if (!buf) return;
    stats.clips++;
    const s = ctx.createBufferSource(); s.buffer = buf; s.playbackRate.value = 0.88 + Math.random() * 0.24;
    // distance takes the top off
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = muffle;
    const g = ctx.createGain(); g.gain.value = gain;
    s.connect(f); f.connect(g); g.connect(sfx); s.start(t);
  }

  function build() {
    ctx = new AudioContext();
    master = ctx.createGain(); master.gain.value = gainNow();
    const comp = ctx.createDynamicsCompressor();
    analyser = ctx.createAnalyser(); analyser.fftSize = 1024;
    master.connect(comp); comp.connect(analyser); gate = ctx.createGain(); gate.gain.value = muted ? 0 : HOUSE; analyser.connect(gate); gate.connect(ctx.destination);   // the mute itself: the last thing before the speaker, set at once, touched by nothing else
    muffle = ctx.createBiquadFilter(); muffle.type = 'lowpass'; muffle.frequency.value = 20000; muffle.connect(master);
    sfx = ctx.createGain(); sfx.connect(muffle);
    amb = ctx.createGain(); amb.connect(muffle);
    music = ctx.createGain(); music.gain.value = 0; music.connect(master);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    engines = ctx.createGain(); engines.gain.value = 0; engines.connect(muffle);
    // the night's rumble: low noise that swells as the raid goes down into the storm and the guns
    const rs = ctx.createBufferSource(); rs.buffer = noise; rs.loop = true; rs.playbackRate.value = 0.35;
    const rf = ctx.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 95; rf.Q.value = 0.9;
    dread = ctx.createGain(); dread.gain.value = 0; rs.connect(rf); rf.connect(dread); dread.connect(sfx); rs.start();
    timer = setInterval(schedule, 200);
    loadClips();
    loadJam();
    loadTakes();
  }

  function burst(t, dur, gain, type, f0, f1, dest = sfx) {
    const s = ctx.createBufferSource(); s.buffer = noise;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f); f.connect(g); g.connect(dest); s.start(t, Math.random(), dur + 0.02);
  }
  function tone(t, dur, gain, type, f0, f1, dest = sfx, attack = 0.005) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0008, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
  }

  // the march: D minor, eight bars round, low brass under a field drum
  const CHORDS = [[38, 50, 53, 57], [38, 50, 53, 57], [34, 50, 53, 58], [36, 48, 52, 55], [38, 50, 53, 57], [31, 50, 55, 58], [33, 49, 52, 57], [38, 50, 53, 57]];
  const BEAT = 0.72;
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  function schedule() {
    if (!ctx || ctx.state !== 'running' || scene !== 'music') return;
    if (nextBar < ctx.currentTime) nextBar = ctx.currentTime + 0.05;
    while (nextBar < ctx.currentTime + 0.6) {
      const c = CHORDS[bar++ % CHORDS.length], t = nextBar;
      stats.bars++;
      for (const m of c) {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m);
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(260, t); f.frequency.linearRampToValueAtTime(900, t + BEAT * 1.5); f.frequency.linearRampToValueAtTime(320, t + BEAT * 4);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0008, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.5); g.gain.setValueAtTime(0.05, t + BEAT * 3); g.gain.exponentialRampToValueAtTime(0.0008, t + BEAT * 4.3);
        o.connect(f); f.connect(g); g.connect(music); o.start(t); o.stop(t + BEAT * 4.4);
      }
      for (const [at, v] of [[0, 0.16], [1, 0.07], [2, 0.12], [2.75, 0.05], [3, 0.08], [3.5, 0.06]]) burst(t + at * BEAT, 0.16, v, 'highpass', 1800, 900, music);
      tone(t, 0.5, 0.22, 'sine', 90, 40, music);
      nextBar += BEAT * 4;
    }
  }

  const ready = () => ctx && ctx.state === 'running';
  // one place for what a change of the mute switch does (the button, the shared switch from another page or tab): gate and master gains at once, also while the
  // context is suspended on the pause, and the crew headset (own output) is told
  function applyMute() {
    if (ctx) { gate.gain.value = muted ? 0 : HOUSE; master.gain.cancelScheduledValues(ctx.currentTime); master.gain.value = gainNow(); }
    onMute(muted);
  }
  if (window.__auMute) window.__auMute.on((m) => { if (m !== muted) { muted = m; try { store.setItem('dday.muted', m ? '1' : '0'); } catch { /* storage is shut */ } applyMute(); } });   // 12-25: __auMute may be missing (script not loaded): then only the button works
  return {
    stats,
    get muted() { return muted; },
    set onmute(f) { onMute = f; f(muted); },   // the headset has its own output: it is told the moment the switch is thrown
    get ctx() { return ctx; },
    get dry() { return master; },
    deafen() {
      if (!muffle) return;
      const f = muffle.frequency, t = ctx.currentTime;
      f.cancelScheduledValues(t); f.setValueAtTime(520, t); f.setValueAtTime(520, t + 0.5); f.exponentialRampToValueAtTime(20000, t + 2.8);
    },
    // hurt engines drag flat, and past half they miss
    engine(damage, t) {
      if (!engineSrc) return;
      const k = Math.min(1, damage / 100);
      engineSrc.playbackRate.value = 1 - 0.2 * k;
      loops.engine.gain.value = k > 0.5 && Math.sin(t * 6.3) + Math.sin(t * 10.7) > 1.5 - k ? 0.45 : 1;
    },
    get volume() { return STEPS[step][0]; },
    nextVolume() {
      step = (step + 1) % STEPS.length;
      try { store.setItem('dday.volume', STEPS[step][0]); } catch { /* storage is shut */ }
      if (ctx) master.gain.setTargetAtTime(gainNow(), ctx.currentTime, 0.03);
    },
    get running() { return !!ready(); },
    // call from a click or key press: browsers only start sound on a gesture
    wake() {
      if (!ctx) build();
      if (ctx.state === 'suspended' && scene !== 'paused') ctx.resume();
    },
    mood(next) {
      scene = next;
      if (!ctx) return;
      if (next === 'paused') { ctx.suspend(); return; }
      if (ctx.state === 'suspended') ctx.resume();
      const t = ctx.currentTime;
      engines.gain.setTargetAtTime(next === 'fly' ? 0.75 : 0.28, t, 0.6);
      music.gain.setTargetAtTime(next === 'music' ? 0.8 : 0, t, next === 'music' ? 0.8 : 0.35);
      rainAt = -1;
      for (const [n, v] of Object.entries(BED)) loops[n]?.gain.setTargetAtTime(next === 'fly' ? v : 0, t, 0.6);
    },
    // every frame of play: how hurt she is, whether we are over the guns, and whether somebody is hitting us (pan -1 left to 1 right, or null)
    tick(dt, {damage = 0, flak = false, running = true, pan = null}) {
      if (!ready() || scene !== 'fly') return;
      const t = ctx.currentTime;
      loops.rattle?.gain.setTargetAtTime(running ? BED.rattle + damage / 100 * 0.75 : 0, t, 0.5);
      loops.flak?.gain.setTargetAtTime(running && flak ? 0.8 : 0, t, running ? 2.5 : 0.8);
      if (!running || pan === null) { strikeIn = Math.min(0.15, strikeIn + dt); return; }
      if ((strikeIn -= dt) > 0) return;
      strikeIn = 0.22 + Math.random() * 0.5;
      strikes(pan, 1 + Math.floor(Math.random() * 3));
    },
    probe() {
      return {total, loaded: Object.keys(buffers).length, failed: [...failed], lastPan, loops: Object.fromEntries(Object.entries(loops).map(([k, g]) => [k, +g.gain.value.toFixed(3)]))};
    },
    toggle() {
      muted = !muted;
      try { store.setItem('dday.muted', muted ? '1' : '0'); } catch { /* storage is shut */ }
      if (window.__auMute) window.__auMute.set(muted);   // the shared switch; its listener below sees muted already equal and does nothing
      applyMute();
      return muted;
    },
    gun() {
      if (!ready()) return;
      stats.gun++;
      const t = ctx.currentTime;
      take('gun', {gain: 0.75});
      // the film's own guns roar under the shots for as long as the trigger is down
      const g = loops.guns?.gain;
      if (g) { g.cancelScheduledValues(t); g.setTargetAtTime(0.42, t, 0.03); g.setTargetAtTime(0, t + 0.17, 0.07); }
    },
    // our rounds going into an aeroplane, dist metres away
    hit(dist = 300, pan = 0, kill = false) {
      if (!ready()) return;
      stats.hit++;
      const t = ctx.currentTime;
      if (!kill && t - hitAt < 0.07) return;
      hitAt = t;
      const v = 0.3 + 0.55 / (1 + dist / 350);
      take('hit', {gain: v, pan: pan * 0.7});
      if (kill) {
        take('hit', {gain: v, pan: pan * 0.7, delay: 0.09, rate: 0.85});
        take('flak.far', {gain: v * 0.9, pan: pan * 0.7, delay: Math.min(0.5, dist / 1500)});
      }
    },
    boom(dist) {
      if (!ready()) return;
      stats.boom++;
      const t = ctx.currentTime + Math.min(1.2, dist / 900), v = 0.75 / (1 + dist / 500);
      blast(t, v * 1.5, 900 + 9000 / (1 + dist / 120));
    },
    flak(dist, near, pan = 0) {
      if (!ready()) return;
      stats.flak++;
      if (near) {
        take('flak.near', {gain: 1, pan: pan * 0.7});
        strikes(pan, 2 + Math.floor(Math.random() * 3), 0.1 + Math.random() * 0.12);
      } else take('flak.far', {gain: 0.6 / (1 + dist / 600), pan: pan * 0.6, delay: Math.min(1.2, dist / 700), lowpass: 700 + 5000 / (1 + dist / 200)});
    },
    // barrels too hot: steam and a sizzle, louder as they go on. k: 0 to 1, below 0 is quiet
    steam(k) {
      k = Math.max(0, Math.min(1, k)); if (!ready() || (!steamed && !k)) return;
      if (!steamed) {
        const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.playbackRate.value = 1.3;
        const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 5200; f.Q.value = 0.6; steamed = ctx.createGain(); steamed.gain.value = 0; s.connect(f); f.connect(steamed); steamed.connect(sfx); s.start();
      }
      if (Math.abs(k - steamAt) > 0.03 || (!k && steamAt)) { steamAt = k; stats.steam = k; steamed.gain.setTargetAtTime(k ? 0.1 + 0.22 * k : 0, ctx.currentTime, 0.12); }
    },
    jam(kind) {
      stats.jam[kind] = (stats.jam[kind] || 0) + 1;
      if (!ready()) return;
      for (const [n, gain, rate] of JAM[kind]) {
        if (!jamBufs[n]) continue;
        const s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime;
        s.buffer = jamBufs[n]; s.playbackRate.value = rate * (0.97 + Math.random() * 0.06);
        g.gain.value = gain;
        if (kind === 'grind') { g.gain.setValueAtTime(gain, t + 0.3); g.gain.exponentialRampToValueAtTime(0.001, t + 0.6); }
        s.connect(g); g.connect(sfx); s.start(t);
        if (kind === 'grind') s.stop(t + 0.62);
      }
      if (kind === 'clack') take('thump', {gain: 0.8, rate: 0.8});
    },
    radio() {
      if (!ready()) return;
      stats.radio++;
      take('radio');
    },
    // one of ours going down, engines and all
    dying() {
      if (!ready()) return;
      take('dying', {gain: 0.8});
    },
    // you have killed them: a low drone and a heart going
    dread() {
      if (!ready()) return;
      const t = ctx.currentTime;
      engines.gain.setTargetAtTime(0.16, t, 0.4);
      tone(t, 9.5, 0.16, 'sawtooth', 58, 33, sfx, 1.2);
      tone(t, 9.5, 0.1, 'sawtooth', 61.5, 34, sfx, 1.2);
      for (let i = 0; i < 9; i++) { tone(t + i * 0.95, 0.28, 0.5, 'sine', 72, 34); tone(t + i * 0.95 + 0.26, 0.26, 0.34, 'sine', 64, 30); }
    },
    impacts() {
      if (!ready()) return;
      const t = ctx.currentTime;
      for (let i = 0; i < 5; i++) blast(t + i * 0.55 + Math.random() * 0.3, 0.75, 1100, 'bigBombBlast');
    },
    whistle() {
      if (!ready()) return;
      const t = ctx.currentTime;
      for (let i = 0; i < 4; i++) tone(t + i * 0.45, 3.6, 0.06, 'sine', 1650 - i * 90, 520, sfx, 0.3);
    },
    // every frame: how much rumble
    night(info, flying) {
      if (!ready() || !dread) return;
      dread.gain.setTargetAtTime(flying ? info.dread * 0.75 : 0, ctx.currentTime, 0.8);
    },
    // every frame: how hard it is raining on the skin, 0..1
    rain(k) {
      if (!ready() || !loops.rain) return;
      const v = scene === 'fly' ? Math.round(k * 40) / 40 : 0;
      if (v === rainAt) return;
      rainAt = v;
      loops.rain.gain.setTargetAtTime(v * 1.5, ctx.currentTime, 0.7);
    },
    // thunder reaching the ship: the storm calls this when the sound has had time to travel from the strike
    thunder(dist, power = 1) {
      if (!ready() || scene !== 'fly') return;
      stats.thunder = (stats.thunder || 0) + 1;
      const near = dist < 1900;
      take(near ? 'thunder.near' : 'thunder.far', {gain: (near ? 1.5 / (1 + dist / 1500) : 1.6 / (1 + dist / 4500)) * power, lowpass: near ? 0 : 500 + 2500 / (1 + dist / 2500)});
    },
    level() {
      if (!ready()) return 0;
      const a = new Float32Array(analyser.fftSize);
      analyser.getFloatTimeDomainData(a);
      return Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);
    },
    stop() { clearInterval(timer); ctx?.close(); },
  };
}
