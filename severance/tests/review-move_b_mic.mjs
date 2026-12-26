// MOVE-2: leave the camera screen while the browser's microphone question is still open, then answer it.
// Shipped camera.js, camtutor.js, pose.js, mic.js are imported; toTitle() is main.js's own text, evaluated with stubs. Only the CDN tracker is a stub.
import { registerHooks } from 'node:module';
import fs from 'node:fs';
const AD = new URL('../js/', import.meta.url).href;   // the tree this file sits in
registerHooks({
  resolve(s, c, n) { return s.startsWith('https://cdn.jsdelivr.net/') ? { url: 'stub:vision', shortCircuit: true } : n(s, c); },
  load(u, c, n) { return u === 'stub:vision' ? { format: 'module', shortCircuit: true, source: 'export const FilesetResolver={forVisionTasks:async()=>({})};export const PoseLandmarker={createFromOptions:async()=>({detectForVideo:()=>({landmarks:[]})})};' } : n(u, c); },
});
const wait = (ms = 5) => new Promise((r) => setTimeout(r, ms));
let micAsk = null, tracks = [];
const track = (kind) => { const t = { kind, live: true, stop() { t.live = false; } }; tracks.push(t); return t; };
const streamOf = (k) => { const t = track(k); return { getTracks: () => [t] }; };
Object.defineProperty(globalThis, 'navigator', { value: { mediaDevices: { getUserMedia: (o) => o.video ? Promise.resolve(streamOf('camera')) : new Promise((ok, no) => { micAsk = { allow: () => ok(streamOf('microphone')), deny: () => no(Object.assign(new Error(), { name: 'NotAllowedError' })) }; }) } }, configurable: true });
const node = () => ({ connect() {}, disconnect() {}, gain: {} });
class AC { constructor() { this.state = 'running'; this.sampleRate = 48000; } createMediaStreamSource() { return node(); } createScriptProcessor() { return node(); } createGain() { return node(); } close() { this.state = 'closed'; return Promise.resolve(); } }
globalThis.window = { AudioContext: AC };
globalThis.document = { hidden: false, fullscreenElement: null, addEventListener() {}, documentElement: {} };
const { install } = await import(AD + 'camera.js'), { Mic } = await import(AD + 'mic.js');
const main = fs.readFileSync(new URL(AD + 'main.js'), 'utf8'), src = /function toTitle\(\) \{[\s\S]*?\n\}/.exec(main)[0];
function page() {
  tracks = []; micAsk = null;
  const els = {}, $ = (id) => (els[id] ||= { classList: { toggle() {}, add() {}, remove() {} }, play: async () => {}, videoWidth: 640, videoHeight: 480, readyState: 4 });
  const hooks = { leave() {} }, mic = new Mic(() => 0), shown = [], log = { swipe: 0 };
  const no = () => {}, S = { prewarm: { gate: null }, state: 'title', tutNext: 0, game: null, clearViews: no, gore: { clear: no }, lens: { clear: no }, words: { clear: no }, world: { build: no }, FLOORS: [0], hooks, mic, audio: { suspend: no, setMood: no }, show: (x) => shown.push(x) };
  const api = { $, hooks, mic, show: S.show, store: { get: () => true, set() {} }, audio: S.audio, touchDevice: false, playSwipe() { S.state = 'play'; log.swipe++; }, newGame: no, get state() { return S.state; }, set state(v) { S.state = v; } };
  S.api = api;
  const toTitle = new Function('S', 'with(S){' + src + '; return toTitle}')(S);
  api.toTitle = toTitle; $('cam-back').onclick = () => toTitle();   // main.js:401
  install(api);
  return { $, S, api, mic, shown, log };
}
const live = () => tracks.filter((t) => t.live).map((t) => t.kind).join('+') || 'none';
let bad = 0;
const say = (name, ok, txt) => { if (!ok) bad++; console.log(ok ? 'PASS' : 'FAIL', name + ':', txt); };
// control: allow both, then quit
let p = page(); p.S.state = 'needcam'; p.$('cam-go').onclick(); await wait(); micAsk.allow(); await wait();
const during = live(); p.$('calib-back').onclick(); await wait();
say('control, both allowed then Back from calibration', live() === 'none' && p.S.state === 'title', `live before: ${during}; after: ${live()}; screen ${p.S.state}`);
// A: the camera screen
p = page(); p.S.state = 'needcam'; p.$('cam-go').onclick(); await wait(); p.$('cam-back').onclick(); await wait();
micAsk.allow(); await wait();
say('Back pressed with the microphone question open, then Allow', live() === 'none' && p.S.state === 'title', `still live: ${live()}; mic.on=${p.mic.on}; screen is "${p.S.state}" (last shown "${p.shown.at(-1)}") instead of "title"; camera running=${p.api.cameraMode.cam.running}`);
// A2: the same, refused
p = page(); p.S.state = 'needcam'; p.$('cam-go').onclick(); await wait(); p.$('cam-back').onclick(); await wait(); micAsk.deny(); await wait();
say('the same, then Block', p.S.state === 'title', `live ${live()}; screen "${p.S.state}"`);
// B: the first-time setup, Use swipe
p = page(); p.api.camTutor.open(); p.$('tut-go').onclick(); await wait(); p.$('tut-swipe').onclick(); await wait(); micAsk.allow(); await wait();
say('first-time setup: "use swipe" with the microphone question open, then Allow', live() === 'none', `still live: ${live()} during a swipe game (state ${p.S.state}, swipe games started ${p.log.swipe})`);
p = page(); p.api.camTutor.open(); p.$('tut-go').onclick(); await wait(); p.$('tut-back').onclick(); await wait(); micAsk.allow(); await wait();
say('first-time setup: Back with the question open, then Allow', live() === 'none', `still live: ${live()}, screen ${p.S.state}`);
console.log(bad, 'failed'); process.exit(bad ? 1 : 0);
