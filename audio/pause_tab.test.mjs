// The game is on its PAUSED card; the player looks at another tab and comes back. What is playing?
// A: Don't Move (severance): shipped audio/sound.js + the shipped setPause and visibilitychange lines of severance/js/main.js.
// B: Smashed TV on a phone: shipped audio/hidden.js (loaded first by its page) + the shipped pause() and visibilitychange lines of swarmbreak/index.html.
import fs from 'node:fs'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url'; const AD = fileURLToPath(new URL('../', import.meta.url)).replace(/\\/g, '/');
const L = {}; globalThis.window = globalThis; globalThis.addEventListener = () => {};
globalThis.document = { hidden: false, addEventListener: (t, f) => { if (t === 'visibilitychange') (L.v ||= []).push(f); } };
const hide = (h) => { document.hidden = h; L.v.forEach((f) => f()); };
class Ctx { constructor() { this.state = 'running'; } resume() { this.state = 'running'; return Promise.resolve(); } suspend() { this.state = 'suspended'; return Promise.resolve(); } }
globalThis.AudioContext = Ctx; globalThis.HTMLMediaElement = class { constructor() { this.paused = true; } play() { this.paused = false; return Promise.resolve(); } pause() { this.paused = true; } };
globalThis.fetch = async () => { throw new Error('no files in this test'); }; console.warn = () => {};
const line = (n, ok, s) => console.log(`${ok ? 'PASS' : 'FAIL'} ${n}: ${s}`);
{ const { Sound } = await import('file:///' + AD + 'audio/sound.js'); const snd = new Sound('file:///x/'); snd.ctx = new Ctx();
  const src = fs.readFileSync(AD + 'severance/js/main.js', 'utf8'), fn = src.match(/function setPause\(on\) \{[\s\S]*?\n\}/)[0], ev = src.match(/document\.addEventListener\('visibilitychange', \(\) => \{ if \(document\.hidden && state === 'play'\) setPause\(true\); \}\);/)[0];
  const g = new Function('audio', 'show', '$', `let state = 'play', mode = 'mouse'; const game = { phase: 'play' }; ${fn}\n${ev} return { setPause, get state() { return state; } };`)({ suspend: (on) => snd.suspend(on) }, () => {}, () => ({}));
  g.setPause(true); g.setPause(false); line('control, Don\'t Move paused and resumed by hand', snd.ctx.state === 'running' && g.state === 'play', `game ${g.state}, sound ${snd.ctx.state}`);
  g.setPause(true); line('control, Don\'t Move paused, no tab switch', snd.ctx.state === 'suspended', `game ${g.state}, sound ${snd.ctx.state}`); g.setPause(false);
  hide(true); hide(false); line('Don\'t Move, tab switched away during play and back', snd.ctx.state === 'suspended', `game is on ${g.state}, sound is ${snd.ctx.state}`); }
{ L.v = []; vm.runInThisContext(fs.readFileSync(AD + 'audio/hidden.js', 'utf8')); const src = fs.readFileSync(AD + 'swarmbreak/index.html', 'utf8');
  const fn = src.match(/\nfunction pause\(\) \{[\s\S]*?\n\}/)[0], ev = src.match(/document\.addEventListener\('visibilitychange', \(\) => \{ if \(document\.hidden\) pause\(\); \}\);/)[0]; const music = new HTMLMediaElement(), any = new Proxy(function () {}, { get: () => any, apply: () => any, set: () => true });
  const scope = { snd: { music }, keys: new Set(), mouse: {}, sticks: {}, hush() {}, $: () => any }; const names = new Proxy(scope, { has: (o, k) => k !== 'document' && k !== 'Math', get: (o, k) => (k in o ? o[k] : k === Symbol.unscopables ? undefined : any), set: (o, k, v) => { o[k] = v; return true; } });
  scope.state = 'play'; scope.paused = false; scope.net = null; scope.trans = null; scope.room = 0; const g = new Function('S', `with (S) { ${fn}\n${ev} return { pause }; }`)(names);
  music.play(); g.pause(); line('control, Smashed TV paused by its button', scope.paused === true && music.paused, `paused card ${scope.paused}, music playing ${!music.paused}`);
  hide(true); hide(false); line('control, already paused, then a tab switch', music.paused, `paused card ${scope.paused}, music playing ${!music.paused}`);
  scope.paused = false; music.play(); hide(true); hide(false); line('Smashed TV, tab switched away during play and back', music.paused, `paused card ${scope.paused}, music playing ${!music.paused}`); }
