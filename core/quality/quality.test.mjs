// node core/quality/quality.test.mjs : simulated devices (a frame = processor + pixels, shown at the screen's own rhythm), old D-Day rule against this one; then every real recording in recordings/
import assert from 'node:assert/strict'; import fs from 'node:fs'; import {createQuality, firstLevel} from './quality.js';
const PR = [2, 1.75, 1.5, 1.25, 1, 0.85, 0.7], rnd = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 4294967296;
// cpu, gpu: ms a frame at 2.0; hz: the screen; hitch: seconds at which one frame takes `long` ms; load(t): the scene's weight
function phone({cpu, gpu, hz = 60, hitch = [], long = 180, load = () => 1, cap = 0}) {
  const r = rnd(7); let t = 0; const left = [...hitch], v = 1000 / hz;
  return {t: () => t, next(level) { const k = (PR[level] / 2) ** 2; let ms = Math.max(cpu, gpu * k + 2) * load(t) * (0.94 + 0.12 * r()); if (left.length && t >= left[0]) { left.shift(); ms = long; } ms = Math.ceil(Math.max(ms, cap) / v - 0.02) * v; t += ms / 1000; return ms; }};
}
function old() { let i = 0, acc = 0, n = 0, good = 0; return {frame(ms) { if (ms >= 400) return i; acc += ms; if (++n < 45) return i; const a = acc / n; acc = n = 0; if (a > 21 && i < PR.length - 1) { i++; good = 0; } else if (a < 15.5 && i > 0 && ++good >= 4) { i--; good = 0; } else if (a >= 15.5) good = 0; return i; }}; }
function fly(q, p, s) { let l = q.level ?? 0, n = 0, slow = 0, px = 0, changes = 0; const end = p.t() + s; while (p.t() < end) { const ms = p.next(l), to = q.frame(ms, true); n++; if (ms > 25) slow++; px += PR[l]; if (to !== l) changes++; l = to; } return {level: l, slow: +(slow / n * 100).toFixed(1), pr: +(px / n).toFixed(2), changes}; }
const make = (more = {}) => createQuality({levels: PR.length, ...more});
const CASES = {
  'strong, 60 Hz': {cpu: 6, gpu: 9}, 'strong, 120 Hz': {cpu: 4, gpu: 7, hz: 120}, 'strong, one stutter': {cpu: 6, gpu: 9, hitch: [5]}, 'strong, four stutters in a second': {cpu: 6, gpu: 9, hitch: [5, 5.2, 5.4, 5.6]},
  'middle': {cpu: 8, gpu: 24}, 'weak': {cpu: 11, gpu: 50}, 'slow processor': {cpu: 28, gpu: 9}, 'power saving, 30 a second': {cpu: 6, gpu: 9, cap: 33}, 'heavy fight for 15 s': {cpu: 6, gpu: 13, load: (t) => (t > 20 && t < 35 ? 1.7 : 1)},
};
const row = {}; for (const [name, d] of Object.entries(CASES)) { const a = fly(old(), phone(d), 90), b = fly(make(), phone(d), 90); row[name] = {a, b}; console.log(name.padEnd(34), 'old', JSON.stringify(a), ' new', JSON.stringify(b)); }
for (const [name, {a, b}] of Object.entries(row)) { assert.ok(b.slow <= a.slow + 3, name + ': no more slow frames than the old rule'); assert.ok(b.pr >= a.pr - 0.06 || b.slow < a.slow - 3, name + ': no less picture for nothing'); assert.ok(b.changes <= 14, name + ': does not pump'); }
for (const name of ['strong, 60 Hz', 'strong, 120 Hz', 'strong, one stutter', 'slow processor', 'power saving, 30 a second']) assert.equal(row[name].b.level, 0, name + ' ends at the full picture');
assert.ok(row.middle.b.slow <= row.middle.a.slow + 0.5 && row['heavy fight for 15 s'].b.slow <= row['heavy fight for 15 s'].a.slow + 0.5, 'a step up costs next to nothing');
// a level that failed is not tried again in this visit; one that was only the careful start is
{ const q = make(), p = phone(CASES.middle), at = []; let l = 0; while (p.t() < 400) { const to = q.frame(p.next(l)); if (to !== l) at.push([l, to]); l = to; } const fell = new Set(); for (const [a, b] of at) { assert.ok(!fell.has(b), 'back to a failed level'); if (b > a) fell.add(a); } }
assert.equal(fly(make({start: 3}), phone(CASES['strong, 60 Hz']), 60).level, 0);
// remembered: the second visit starts where the first ended, another screen or a damaged note does not
const m = new Map(), store = {getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k)}, keep = {key: 'q', store, sig: 'a'};
const first = fly(make(keep), phone(CASES.weak), 60), second = make(keep); assert.ok(first.level > 0); assert.equal(second.level, first.level);
assert.ok(fly(second, phone(CASES.weak), 60).slow <= first.slow); assert.equal(make({...keep, sig: 'b'}).level, 0); assert.equal(make({...keep, now: () => Date.now() + 15 * 864e5}).level, 0);
for (const junk of ['{', 'null', '{"level":99,"sig":"a"}', '{"level":"2","sig":"a","at":1}', '[]']) { m.set('q', junk); assert.equal(make(keep).level, 0); }
assert.equal(make({key: 'q', store: {getItem() { throw new Error('blocked'); }, setItem() { throw new Error('full'); }}}).level, 0);
{ const q = make({key: 'q', store: {getItem: () => null, setItem() { throw new Error('full'); }}}); fly(q, phone(CASES.weak), 20); assert.ok(q.level > 0, 'works without a store'); }
// not measured in menus; forced stays; the first guess
{ const q = make(); for (let i = 0; i < 900; i++) q.frame(80, false); assert.equal(q.level, 0); q.force(3); for (let i = 0; i < 900; i++) q.frame(80); assert.equal(q.level, 3); }
assert.equal(firstLevel(7, {memory: undefined, cores: 4}), 0); assert.equal(firstLevel(7, {memory: 8, cores: 8}), 0); assert.equal(firstLevel(7, {memory: 2, cores: 8}), 3); assert.equal(firstLevel(7, {memory: 4, cores: 4}), 2);
const dir = new URL('./recordings/', import.meta.url); let files = []; try { files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')); } catch {}
for (const f of files) { const r = JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8')), q = make(); let l = 0, changes = 0; for (const ms of r.ms) { const to = q.frame(ms); if (to !== l) changes++; l = to; } console.log('recording', f, r.ms.length, 'frames ->', q.level, 'changes', changes); assert.ok(changes <= 3 + r.ms.reduce((s, x) => s + x, 0) / 15000, f + ': pumps'); if (r.level !== undefined) assert.equal(q.level, r.level, f); }
console.log(`quality: ok (${Object.keys(CASES).length} simulated devices, ${files.length} real recordings)`);
