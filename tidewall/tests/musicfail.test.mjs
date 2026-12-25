// A music file that fails to decode must not freeze the page (TIDEWALL-1): the piece stays silent, _decode is asked once. node tidewall/tests/musicfail.test.mjs
const node = () => new Proxy(function () {}, { get: (t, k) => (k === 'connect' ? () => node() : k === 'then' ? undefined : (k in t ? t[k] : (t[k] = new Proxy({ value: 0 }, { get: (a, b) => (b in a ? a[b] : () => {}) })))), set: () => true });
let decodes = 0;
globalThis.AudioContext = class { constructor() { this.currentTime = 0; this.sampleRate = 48000; this.state = 'running'; this.destination = node(); }
  createGain() { return node(); } createDynamicsCompressor() { return node(); } createBiquadFilter() { return node(); } createBufferSource() { return node(); } createBuffer() { return node(); }
  decodeAudioData() { decodes++; return Promise.reject(new Error('broken file')); } };
const { SoundPlayer } = await import('../app/sound.js'); const { SOUNDS } = await import('../app/soundbank.js');
const key = Object.keys(SOUNDS).find((k) => SOUNDS[k].lazy && SOUNDS[k].mode === 'loop' || SOUNDS[k].lazy);
const sp = new SoundPlayer({ Sfx: new Proxy({}, { has: () => true }), SampleRate: 48000, make() {} });
sp.raw.set(SOUNDS[key].files[0].file, new ArrayBuffer(8));
sp._startMusic(key);
let ticks = 0; await new Promise((res) => { const t = () => (++ticks >= 50 ? res() : setTimeout(t, 2)); t(); });
const ok = decodes === 1 && sp.loadErrors.length === 1;
console.log(ok ? 'ok: one decode, silent' : 'FAIL decodes=' + decodes + ' errors=' + sp.loadErrors.length); process.exit(ok ? 0 : 1);
