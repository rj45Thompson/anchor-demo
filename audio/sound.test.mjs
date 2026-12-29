// node audio/sound.test.mjs : audio/sound.js without a browser (a recording fake of Web Audio). No other tool needed.
// 1 the default graph is exactly what the committed version before the 12-28 additions builds (so today's users sound the same); 2 blocked storage does not throw;
// 3 classes: trim and ducking; 4 voice limit, rank, per-tick; 5 download retry; 6 one last volume.
import { execFileSync } from 'node:child_process'; import { writeFileSync, mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import { join } from 'node:path'; import { pathToFileURL, fileURLToPath } from 'node:url';
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', m, c ? '' : JSON.stringify(x ?? '')); };

// ---- a fake of the parts of Web Audio that sound.js uses; every node logs what it is and what it is connected to
let LOG = [], NID = 0;
class Param { constructor(v) { this.value = v; this.calls = []; } setTargetAtTime(v, t, k) { this.calls.push(['target', v]); this.value = v; } cancelScheduledValues() {} setValueAtTime(v) { this.calls.push(['set', v]); this.value = v; }
  linearRampToValueAtTime(v, t) { this.calls.push(['ramp', v, t]); this.value = v; } setValueCurveAtTime() {} }
class Node { constructor(kind) { this.kind = kind; this.id = ++NID; this.out = []; LOG.push(['new', kind, this.id]); }
  connect(d) { this.out.push(d); LOG.push(['connect', this.kind + this.id, d.kind ? d.kind + d.id : 'destination']); return d; } disconnect(d) { LOG.push(['disconnect', this.kind + this.id, d && d.kind ? d.kind + d.id : 'all']); this.out = d ? this.out.filter((x) => x !== d) : []; } }
class Gain extends Node { constructor() { super('gain'); this.gain = new Param(1); } }
class Src extends Node { constructor() { super('src'); this.playbackRate = new Param(1); this.buffer = null; } start() { LOG.push(['start']); } stop() { this.stopped = true; if (this.onended) this.onended(); } }
let T = 0;
class FakeAC { constructor() { this.state = 'running'; this.destination = new Node('dest'); this.listener = {}; this.sampleRate = 32000; this.handlers = {}; }
  get currentTime() { return T; } addEventListener(e, f) { this.handlers[e] = f; } suspend() { this.state = 'suspended'; return Promise.resolve(); } close() { this.closed = true; this.state = 'closed'; return Promise.resolve(); } resume() { this.state = 'running'; return Promise.resolve(); }
  createGain() { return new Gain(); } createBufferSource() { return new Src(); } createDynamicsCompressor() { const n = new Node('comp'); n.threshold = new Param(0); n.knee = new Param(0); n.ratio = new Param(0); n.attack = new Param(0); n.release = new Param(0); return n; }
  createAnalyser() { const n = new Node('meter'); n.fftSize = 0; n.getFloatTimeDomainData = () => {}; return n; } createConvolver() { return new Node('verb'); }
  createBuffer(ch, n) { return { duration: n / 32000, getChannelData: () => new Float32Array(n) }; } createPanner() { const n = new Node('pan'); n.positionX = new Param(0); n.positionY = new Param(0); n.positionZ = new Param(0); return n; } }
class FakeOAC { decodeAudioData(data, ok) { ok({ duration: 0.5 }); } }
const store = new Map(); let blocked = false;
globalThis.localStorage = new Proxy({}, { get(_, k) { if (blocked) throw new Error('SecurityError'); if (k === 'getItem') return (key) => (store.has(key) ? store.get(key) : null); if (k === 'setItem') return (key, v) => store.set(key, String(v)); return undefined; } });
Object.defineProperty(globalThis, 'localStorage', { get() { if (blocked) throw new Error('SecurityError'); return { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) }; }, configurable: true });
globalThis.AudioContext = FakeAC; globalThis.OfflineAudioContext = FakeOAC;
const LISTEN = new Set(); const addL = (t, f) => LISTEN.add(t + ':' + (f._id ??= ++NID)), remL = (t, f) => LISTEN.delete(t + ':' + f._id);
globalThis.document = { hidden: false, addEventListener: addL, removeEventListener: remL }; globalThis.addEventListener = addL; globalThis.removeEventListener = remL;
let MANIFEST = {}, FAIL = {}, FETCHES = {};
globalThis.fetch = async (url) => { const f = String(url).split('/').pop(); FETCHES[f] = (FETCHES[f] || 0) + 1;
  if (FAIL[f] && FETCHES[f] <= FAIL[f]) return { ok: false, status: 503 };
  if (f === 'sfx.json') return { ok: true, json: async () => MANIFEST };
  return { ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(8) }; };

// the version before this change, from git, to compare graphs with (skipped if git or the commit is not there)
let Old = null;
try { const src = execFileSync('git', ['show', 'e3b86f32:audio/sound.js'], { cwd: fileURLToPath(new URL('..', import.meta.url)), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const d = mkdtempSync(join(tmpdir(), 'snd-')); writeFileSync(join(d, 'sound_old.mjs'), src); Old = (await import(pathToFileURL(join(d, 'sound_old.mjs')).href)).Sound; } catch (e) { console.log('SKIP the comparison with the old version (no git history here):', String(e.message).split('\n')[0]); }
const { Sound } = await import('./sound.js');

const MAN = { events: { cut: { files: ['cut1.mp3', 'cut2.mp3', 'cut3.mp3'], max: 3, gain: 0.8 }, boom: { files: ['b1.mp3'], bus: 'big', verb: 0.3 }, room: { files: ['room.mp3'], bus: 'amb' },
  voiceA: { files: ['va.mp3'], class: 'voice', rank: 5 }, hitA: { files: ['ha.mp3'], class: 'hit', rank: 0 }, hitB: { files: ['hb.mp3'], rank: 0 }, vip: { files: ['vip.mp3'], rank: 9 } },
  trimDb: -2, classes: { voice: { trimDb: 3, duck: { hit: 0.6 }, duckBack: 0.5 }, hit: { trimDb: -6 } } };
const make = async (C, opts) => { LOG = []; NID = 0; T = 0; const s = new C('http://x/sfx/', { unlock: false, ...opts }); await s.ready; s.unlock(); return s; };
const sig = () => LOG.filter((e) => e[0] !== 'start').map((e) => e.join(':')).join('|');

// 1 default graph equals the old graph
MANIFEST = MAN;
if (Old) {
  const run = async (C) => { const s = await make(C); const a = s.play('cut'); s.play('cut'); s.play('boom', { at: [1, 2, 3] }); s.loop('room', 'room'); s.duck('sfx', 0.5, 1); a.stop(); s.setEnabled(false); s.setEnabled(true); return { sig: sig(), fired: s.fired, probe: s.probe().state, failed: s.failed }; };
  const mp = Math.random; let seed = 7; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const o = await run(Old); seed = 7; const n = await run(Sound); Math.random = mp;
  ok(o.sig === n.sig, 'a game that uses none of the new options builds exactly the old audio graph', { old: o.sig.slice(0, 200), now: n.sig.slice(0, 200) });
  ok(JSON.stringify(o.fired) === JSON.stringify(n.fired) && o.failed.length === n.failed.length, 'same events fired, nothing failed', [o.fired, n.fired]);
}
// 2 blocked storage
blocked = true;
if (Old) { let oldThrew = false; try { Old.setMuted(true); Old.muted(); } catch { oldThrew = true; } ok(oldThrew, 'the fault: with blocked storage the OLD version throws on setMuted / muted (it failed before, passes now)'); }
let threw = null; try { Sound.setMuted(true); ok(Sound.muted() === true, 'blocked storage: mute is kept in memory'); Sound.setMuted(false); ok(Sound.muted() === false, 'blocked storage: unmute works'); Sound.setVolume(0.5); ok(Sound.vol() === 0.5, 'blocked storage: volume kept in memory');
  const s = await make(Sound); ok(s.failed.length === 0 && s.master, 'blocked storage: the sound still loads and plays', s.failed); } catch (e) { threw = e; }
ok(!threw, 'blocked storage: nothing throws', threw && String(threw)); blocked = false; Sound._mem = {}; store.clear();
// 3 classes
{ const s = await make(Sound); const before = LOG.length;
  s.play('hitA'); const hb = Object.values(s.classBuses).find((b) => b.cls === 'hit'); ok(hb && Math.abs(hb.base - Math.pow(10, -6 / 20)) < 1e-9, 'class trim: hit is -6 dB on its own bus', hb && hb.base);
  s.play('voiceA'); const vb = Object.values(s.classBuses).find((b) => b.cls === 'voice'); ok(vb && Math.abs(vb.base - Math.pow(10, 3 / 20)) < 1e-9, 'class trim: voice is +3 dB', vb && vb.base);
  const last = hb.g.gain.calls.filter((c) => c[0] === 'ramp'); ok(last.length >= 2 && Math.abs(last[0][1] - hb.base * 0.6) < 1e-9 && Math.abs(last[1][1] - hb.base) < 1e-9, 'a voice ducks the hits to 0.6 and they come back', last);
  const nb = Object.keys(s.classBuses).length; s.play('hitB'); ok(Object.keys(s.classBuses).length === nb, 'an event with no class goes straight to its bus (no class node made)', Object.keys(s.classBuses)); }
// 4 voice limit
{ const s = await make(Sound, { voiceLimit: 3 }); const h = [s.play('hitB'), s.play('hitB'), s.play('hitB')]; ok(h.every(Boolean) && s.voices.length === 3, 'three at once are allowed');
  const f4 = s.play('hitB'); ok(f4 && s.voices.length === 3 && !s.voices.includes(h[0]), 'a fourth of the same rank steals the oldest (the newest sound wins), still 3 voices', s.voices.length);
  const v = s.play('voiceA'); ok(v && s.voices.length === 3 && s.voices.includes(v), 'a higher rank steals the oldest lowest voice', s.voices.length);
  s.play('vip'); ok(s.voices.length === 3 && s.voices.some((x) => x.rank === 9), 'rank 9 gets in', s.voices.map((x) => x.rank));
  const full = await make(Sound, { voiceLimit: 2 }); full.play('vip'); full.play('vip'); ok(full.play('hitB') === null && full.voices.length === 2, 'a low rank cannot steal from higher ranks: it is refused', full.voices.map((x) => x.rank));
  const t = await make(Sound, { perTick: 2 }); const n = [t.play('cut'), t.play('hitB'), t.play('boom'), t.play('vip')].filter(Boolean).length; ok(n === 2, 'perTick 2: only two new sounds start in one frame', n); }
// 5 retry
{ FAIL = { 'cut2.mp3': 2 }; FETCHES = {}; let s = await make(Sound); ok(s.failed.includes('cut2.mp3'), 'no retries: a file that fails once stays failed', s.failed);
  FETCHES = {}; s = await make(Sound, { retries: 3 }); ok(s.failed.length === 0 && FETCHES['cut2.mp3'] === 3, 'retries 3: the file that failed twice loads on the third try', [s.failed, FETCHES['cut2.mp3']]);
  FAIL = { 'cut3.mp3': 1 }; FETCHES = {}; s = await make(Sound); ok(s.failed.includes('cut3.mp3'), 'one failure leaves it failed'); const r = await s.retry(); ok(r === true && s.failed.length === 0 && s.buffers.has('cut3.mp3'), 'retry() loads what failed', s.failed);
  FAIL = {}; FETCHES = {}; FAIL['nofile.mp3'] = 99; }
// 6 one last volume
{ const s = await make(Sound); ok(!s.out && LOG.filter((e) => e[0] === 'new' && e[1] === 'gain').length > 0, 'default: no output stage');
  s.setOutput(0.5); ok(s.out && s.out.gain.value === 0.5, 'setOutput builds one gain after the limiter and sets it', s.out && s.out.gain.value);
  const lim = s._lim; ok(lim.out.includes(s.out) && !lim.out.includes(s.meter) && s.out.out.includes(s.meter), 'graph: limiter -> out -> meter', null);
  const u = await make(Sound, { output: 0.7 }); ok(u.out && u.out.gain.value === 0.7, 'the option output: 0.7 does the same'); }
// 7 dispose
{ const before = LISTEN.size; const s = new Sound('http://x/sfx/', {}); await s.ready; const during = LISTEN.size; s.unlock(); s.play('cut'); s.play('boom'); s.loop('room', 'room'); await new Promise((r) => setTimeout(r, 30));
  ok(during > before && s.timer, 'a Sound has listeners and a timer while it lives', { before, during, timer: !!s.timer }); const c = s.ctx, live = Object.values(s.live).flat().length;
  s.dispose(); ok(LISTEN.size === before, 'dispose removes every listener it added', { before, now: LISTEN.size }); ok(s.timer === null && c.closed === true, 'dispose clears the timer and closes the audio context', { timer: s.timer, closed: c.closed });
  ok(live >= 2 && Object.values(s.live).flat().length === 0 && !Sound.all.has(s), 'voices stopped, no longer listed in Sound.all', live);
  ok(s.play('cut') === null && (s.loop('room', 'room'), true) && Object.keys(s.loops).length === 0, 'after dispose play() is null and loop() does nothing'); s.dispose(); ok(true, 'a second dispose() is harmless'); }
console.log(bad ? bad + ' FAILED' : 'all ok'); process.exit(bad ? 1 : 0);
