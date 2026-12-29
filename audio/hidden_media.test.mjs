// node audio/hidden_media.test.mjs : audio/hidden.js must not keep every finished sound clip for good (500 shots = 500 Audio objects held for the whole session)
import fs from 'node:fs'; import vm from 'node:vm'; import { fileURLToPath } from 'node:url'; const AD = fileURLToPath(new URL('../', import.meta.url)).replace(/\\/g, '/');
globalThis.window = globalThis; globalThis.addEventListener = () => {}; const vis = []; globalThis.document = { hidden: false, addEventListener: (t, f) => { if (t === 'visibilitychange') vis.push(f); } };
globalThis.AudioContext = class { constructor() { this.state = 'running'; } resume() { this.state = 'running'; return Promise.resolve(); } suspend() { this.state = 'suspended'; return Promise.resolve(); } };
globalThis.HTMLMediaElement = class { constructor() { this.paused = true; this.l = {}; } addEventListener(t, f) { (this.l[t] ||= []).push(f); } play() { this.paused = false; return Promise.resolve(); } pause() { this.paused = true; } end() { this.paused = true; (this.l.ended || []).forEach((f) => f()); } };
vm.runInThisContext(fs.readFileSync(AD + 'audio/hidden.js', 'utf8'));
let bad = 0; const ok = (c, m, x) => { if (!c) bad++; console.log(c ? 'PASS' : 'FAIL', m, c ? '' : JSON.stringify(x ?? '')); };
const shots = []; for (let i = 0; i < 500; i++) { const a = new HTMLMediaElement(); a.play(); shots.push(a); }
ok(__hiddenMedia.size === 500, 'while playing, every clip is tracked (so a hidden tab pauses it)', __hiddenMedia.size);
shots.forEach((a) => a.end()); ok(__hiddenMedia.size === 0, '500 clips that finished are forgotten', __hiddenMedia.size);
const again = shots[0]; again.play(); ok(__hiddenMedia.size === 1, 'a clip played again is tracked again', __hiddenMedia.size);
const m = new HTMLMediaElement(); m.play(); document.hidden = true; vis.forEach((f) => f()); ok(m.paused && m.__hiddenByTab, 'a playing clip is paused by a hidden tab', m.paused);
m.end(); ok(__hiddenMedia.has(m), 'a clip we paused is kept until the tab is back (end while hidden must not lose it)', null);
document.hidden = false; vis.forEach((f) => f());
console.log(bad ? bad + ' FAILED' : 'all ok'); process.exit(bad ? 1 : 0);
