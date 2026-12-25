// The camera and the rounds of Ring Roll, Rim Riot and Whomp Hollow, on the shipped pages (graphics are stand-ins). node gameui/camrounds.test.mjs [game] [off|pause]
import { spawnSync } from 'node:child_process';
const [, , game, what] = process.argv;
if (!game) {
  let bad = 0; for (const g of ['ringroll', 'rimriot', 'whomp']) for (const w of ['off', 'pause']) { const r = spawnSync(process.execPath, [import.meta.filename, g, w], { encoding: 'utf8' }); process.stdout.write(r.stdout); if (r.status) { bad++; process.stdout.write(r.stderr.slice(-600)); } }
  { const r = spawnSync(process.execPath, [import.meta.filename, 'air-hockey', 'off'], { encoding: 'utf8' }); process.stdout.write(r.stdout); if (r.status) { bad++; process.stdout.write(r.stderr.slice(-600)); } }
  console.log(bad ? `${bad} FAILED` : 'camrounds ok'); process.exit(bad ? 1 : 0);
}
const { hooks, dom, run, settle, ptr, $, url, El } = await import('./pagekit.mjs'); let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(`${c ? 'PASS' : 'FAIL'} ${game}: ${m}`); };
hooks({ 'arcadehall.js': 'export const inHall = async () => null;', 'endstage.js': 'export const endStage = async () => ({ on: false, open() { this.on = true; }, close() { this.on = false; }, tick() {}, warm() {} }); export const nameOf = (i) => `P${i + 1}`; export const winner = () => "WIN";' });
const D = dom({ html: game + '/index.html', coarse: true, search: '?seed=5' }); globalThis.location.search = '?seed=5';
if (game === 'air-hockey') { const q0 = El.prototype.querySelector, kept = new WeakMap(); El.prototype.querySelector = function (s) { const e = q0.call(this, s); if (e) return e; if (!kept.has(this)) kept.set(this, {}); return (kept.get(this)[s] ||= Object.assign(new El('i'), { parentNode: this })); }; }   // the stand-in page is flat
if (game === 'air-hockey') globalThis.Image = class { constructor() { this.width = this.height = 8; } set src(v) { queueMicrotask(() => this.onload?.()); } };
await import(url(game + '/main.js')); await run(0.5);
const A = () => window.__ring || window.__rim || window.__whomp, touch = (n) => $('cnt').querySelectorAll('button').find((b) => b.dataset.n === String(n)).click();
const end = () => { if (game === 'whomp') A().finish([10]); else for (const L of A().lanes) { L.left = 0; L.over = true; } };
if (game === 'air-hockey') {
  for (let k = 0; k < 40 && !window.__ahReady; k++) { await settle(50); await run(0.1); } if (!window.__ahReady) throw new Error('page not ready ' + __errs); let on = false; $('mc').click(); const S = window.__setup, src = S.source; Object.defineProperty(src, 'running', { get: () => on }); src.start = async () => { on = true; }; src.stop = () => { on = false; };
  const mode = () => document.body.dataset.mode, lock = { slots: [0], span: [.2], shoulderY: [.4], n: 1, laneW: 1 }, hub = { poll: () => [null], lock }, go = async () => { if (S.step === 'allow') await S.press(); await settle(); S.close(); S.o.onReady(hub, lock); await run(1); };
  await go(); ok(on && $('cover').hidden, 'camera on in a camera match'); window.__ah.fast(9999); await run(2); $('again').click(); await run(40); ok(on && S.el.hidden, 'a quick PLAY AGAIN keeps the camera for the whole match');
  window.__ah.fast(9999); await run(30); ok(!on, 'left on the result: off by itself'); $('again').click(); await run(0.2); ok(!S.el.hidden && S.step === 'allow', 'PLAY AGAIN then asks for the camera again'); await go(); ok(on && $('over').hidden, 'and the match starts');
  $('home').click(); ok(!on, 'back to the title: off'); $('mc').click(); await go(); window.__ah.fast(9999); $('home').click(); $('m1').click(); await run(1); ok(!on, 'going on by touch: off'); process.exit(bad ? 1 : 0);
}
const S = window.__setup;
if (what === 'off') {
  let on = false; const src = S.source; Object.defineProperty(src, 'running', { get: () => on }); src.start = async () => { on = true; }; src.stop = () => { on = false; };
  const lock = { slots: [0, 1, 2, 3], span: [.2, .2, .2, .2], shoulderY: [.4, .4, .4, .4], n: 1, laneW: 1 }, hub = { poll: () => [null, null, null, null], lock };
  const camRound = async () => { $('cam').click(); if (S.step === 'allow') await S.press(); await settle(); S.close(); S.o.onReady(hub, lock); await run(3); };
  await camRound(); ok(on, 'camera on during a camera round'); end(); await run(2); ok(A().mode() === 'over' && on, 'still on for a quick PLAY AGAIN');
  await camRound(); await run(40); ok(on, 'the next camera round keeps it, past the time it would go off'); end(); await run(2);
  touch(1); await run(0.2); ok(!on, 'going on by touch turns it off at once');
  end(); await run(2); await camRound(); end(); await run(30); ok(!on, 'left on the result: off by itself');
  await camRound(); ok(on && A().mode() === 'play', 'PLAY WITH CAMERA afterwards works again');
  end(); await run(2); $('cam').click(); await run(40); ok(on, 'not turned off under the camera screen');
}
if (what === 'pause') {
  touch(1); await run(3); const L = A().lanes[0]; L.score = 120; $('pause').click(); await run(5);
  const b = $('resume'); ok(b && !b.hidden && !$('menu').hidden, 'pause in a touch round shows RESUME'); b?.click(); await run(0.5);
  ok(A().lanes[0] === L && L.score === 120 && A().mode() === 'play' && $('menu').hidden && !$('pause').hidden, 'RESUME goes on with the same round');
  $('pause').click(); await run(0.2); touch(1); await run(0.5); ok(A().lanes[0] !== L, 'a new round can still be started from the pause');
  end(); await run(2); ok(!$('resume') || $('resume').hidden, 'no RESUME on the result');
}
process.exit(bad ? 1 : 0);
