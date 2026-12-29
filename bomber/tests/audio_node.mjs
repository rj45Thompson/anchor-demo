// node bomber/tests/audio_node.mjs : Bakudan's sound on the shared engine, without a browser (fake Web Audio; the real-browser takes.mjs stays the check for loudness).
import { readFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', m, c ? '' : JSON.stringify(x ?? '')); };
class P { constructor(v) { this.value = v; } setTargetAtTime(v) { this.value = v; } cancelScheduledValues() {} setValueAtTime(v) { this.value = v; } linearRampToValueAtTime(v) { this.value = v; } setValueCurveAtTime() {} }
class N { constructor(k) { this.k = k; this.gain = new P(1); this.playbackRate = new P(1); this.threshold = new P(0); this.knee = new P(0); this.ratio = new P(0); this.attack = new P(0); this.release = new P(0); this.starts = 0; }
  connect() { return this; } disconnect() {} start() { this.starts++; STARTS.push(this); } stop() { if (this.onended) this.onended(); } getFloatTimeDomainData() {} }
let T = 0; const STARTS = [];
globalThis.AudioContext = class { constructor() { this.state = 'running'; this.destination = new N('dest'); this.listener = {}; this.sampleRate = 32000; } get currentTime() { return T; } addEventListener() {} suspend() { this.state = 'suspended'; return Promise.resolve(); } resume() { this.state = 'running'; return Promise.resolve(); }
  createGain() { return new N('gain'); } createBufferSource() { return new N('src'); } createDynamicsCompressor() { return new N('comp'); } createAnalyser() { return new N('meter'); } createConvolver() { return new N('verb'); } createBuffer() { return { duration: 1, getChannelData: () => new Float32Array(4) }; } createPanner() { return new N('pan'); } };
globalThis.OfflineAudioContext = class { decodeAudioData(d, ok) { ok({ duration: 1 }); } };
const store = new Map(); globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) };
globalThis.window = globalThis; globalThis.document = { hidden: false, addEventListener() {}, removeEventListener() {} }; globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};
const ROOT = fileURLToPath(new URL('../', import.meta.url)).replace(/\\/g, '/'); const MAN = JSON.parse(readFileSync(ROOT + 'sfx/sfx.json', 'utf8'));
globalThis.fetch = async (u) => { const f = String(u).split('/sfx/').pop(); if (f === 'sfx.json') return { ok: true, json: async () => MAN }; return { ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(8) }; };
const a = await import('../audio.js');
a.startAudio(); await new Promise((r) => setTimeout(r, 50));
ok(['boom', 'crate', 'stone', 'drop', 'kick', 'die'].every((k) => a.probe.loaded[k] === 5) && a.probe.loaded.fuse === 3 && a.probe.loaded.champion === 1, 'every sound file named in sfx/sfx.json loads (5/3/1 takes as before)', a.probe.loaded);
ok(MAN.events.music && MAN.events.music.gain === 0.4 && MAN.events.boom.gain === 0.75 && MAN.events.boom.vol === 0, 'levels as in the old player: boom 0.75, music 0.40, no random level');
const before = STARTS.length; a.sfx.boom(); const n1 = STARTS.length - before; a.sfx.boom(); ok(n1 === 1 && STARTS.length - before === 1, 'a chain of bombs inside 60 ms is one bang', [n1, STARTS.length - before]);
T += 0.07; a.sfx.boom(); ok(STARTS.length - before === 2, 'after 60 ms the next one plays');
const seq = []; for (let i = 0; i < 40; i++) { T += 0.1; a.sfx.crate(); } const pl = a.probe.played.crate; ok(pl.length === 40 && new Set(pl).size === 5 && pl.every((x, i) => !i || x !== pl[i - 1]), 'five crate takes, all used, never the same twice running', pl);
a.toggleSfx(); const b2 = STARTS.length; T += 0.1; a.sfx.boom(); ok(STARTS.length === b2 && a.sfxLabel() === 'Sounds: off', 'sounds off: nothing plays, label says so'); a.toggleSfx(); T += 0.1; a.sfx.boom(); ok(STARTS.length === b2 + 1, 'sounds on again plays');
const on = a.musicLabel(); const m0 = a.toggleMusic(); ok(m0 === false && on === 'Music: on' && a.musicLabel() === 'Music: off', 'music toggle'); a.toggleMusic();
a.duck(true); a.duck(false); ok(true, 'duck(true/false) runs'); ok(!('place' in a.sfx) && typeof a.sfx.win === 'function' && typeof a.sfx.fuse === 'function', 'the same sfx names as before (place is optional in main.js)');
console.log(bad ? bad + ' FAILED' : 'all ok'); process.exit(bad ? 1 : 0);
