// node kit/touch.test.mjs : recorded touch sequences against the shared touch code (kit/input.js slider + makeControls, kit/pad.js padState)
import { sliderState, makeControls } from './input.js';
import { padState } from './pad.js';
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } else console.log('ok  ', m); };
// ---- slider
{ const s = sliderState(); s.down(1, 100, 0); ok(!s.down(2, 300, 10), 'a second finger does not take the slider'); s.move(2, 400); s.move(1, 130); ok(s.read().dx === 30, 'only the first finger moves it (dx 30)');
  s.up(2, 400, 50); ok(s.read().holding, 'the second finger lifting does not let go'); s.up(1, 130, 400); ok(!s.read().holding && !s.read().tap, 'a long press with a move is not a tap'); }
{ const s = sliderState(); s.down(5, 10, 0); s.up(5, 10, 8); const r = s.read(); ok(r.tap && !r.holding, 'down and up inside one frame: the tap is kept until read()'); ok(!s.read().tap, 'the tap is delivered once'); }
{ const s = sliderState(); s.down(1, 10, 0); s.move(1, 60); s.cancel(); const r = s.read(); ok(r.cancelled && !r.holding && !r.tap, 'a lost finger cancels, never taps'); s.up(1, 60, 100); ok(!s.read().tap, 'the late pointerup of the lost finger is ignored'); ok(s.down(9, 0, 200), 'a new finger can take over after a cancel'); }
{ const s = sliderState({ dead: 6 }); s.down(1, 100, 0); s.move(1, 104); ok(s.read().dx === 0, 'inside the dead zone nothing moves'); s.move(1, 120); ok(s.read().dx === 20, 'past it the real distance counts'); }
// ---- pad
{ const P = padState(); P.press('punch', 0, 1); P.press('punch', 5, 2); P.release('punch', 2); ok(P.read().punch, 'a second finger cannot let go of a button the first one holds'); P.release('punch', 1); ok(!P.read().punch, 'the owner lets go'); }
{ const P = padState(); P.press('jump', 0); P.release('jump'); const r = P.read(); ok(r.jump && r.pressed.jump, 'a tap shorter than a frame is not lost'); }
{ const P = padState(); P.press('punch', 0, 1); P.stick(30, 0, 50); P.reset(); const r = P.read(); ok(!r.punch && r.x === 0 && !r.pressed.punch, 'reset lets go of stick and buttons and counts no tap'); }
{ const P = padState(); P.stick(2, 0, 50); ok(Math.abs(P.read().x - 0.04) < 1e-9, 'dead = 0 keeps today\'s stick (2/50)'); P.stick(30, 40, 50); ok(Math.abs(Math.hypot(P.read().x, P.read().y) - 1) < 1e-9, 'full throw reads 1'); }
{ const P = padState(); P.stick(4, 0, 50, 0.15); ok(P.read().x === 0, 'inside the dead zone the stick reads 0'); P.stick(50, 0, 50, 0.15); ok(Math.abs(P.read().x - 1) < 1e-9, 'with a dead zone full throw still reaches 1'); P.stick(28.75, 0, 50, 0.15); ok(Math.abs(P.read().x - 0.5) < 1e-9, 'and it scales smoothly (halfway = 0.5)'); }
// ---- makeControls
const io = (o = {}) => ({ keys: new Set(), pointer: { x: 0, y: 0, down: false, pressed: false, ...o }, pads: [] });
{ const c = makeControls({ mode: 'drag' }); c.read(0, io({ x: 200, y: 200, down: true, pressed: true })); c.read(0, io({ x: 200, y: 280, down: true }));
  const r = c.read(0, io({ x: 200, y: 280, down: false })); ok(r.release && r.release.power > 0.5, 'today: letting go of a pull still shoots (users unchanged)'); }
{ const c = makeControls({ mode: 'drag' }); c.read(0, io({ x: 200, y: 200, down: true, pressed: true })); c.read(0, io({ x: 200, y: 280, down: true })); const r = c.read(0, io({ x: 200, y: 280, down: false, cancelled: true })); ok(!r.release && !r.drag, 'a lost finger (pointer.cancelled) never shoots'); }
{ const c = makeControls({ mode: 'drag' }); c.read(0, io({ x: 200, y: 200, down: true, pressed: true })); c.read(0, io({ x: 200, y: 280, down: true })); c.cancel(); const r = c.read(0, io({ x: 200, y: 280, down: false })); ok(!r.release, 'cancel() (app switch, rotation, pause) drops the pull without a shot'); }
{ const c = makeControls({ mode: 'stick', buttons: [] }); c.fit({ w: 390, h: 780 }); const t = (m) => ({ keys: new Set(), pointer: { down: false }, touches: new Map(m), pads: [] });
  c.read(0, t([[1, { id: 1, x: 100, y: 600, sx: 100, sy: 600 }]])); const r = c.read(0, t([[1, { id: 1, x: 140, y: 600, sx: 100, sy: 600 }], [2, { id: 2, x: 60, y: 500, sx: 60, sy: 500 }]]));
  ok(r.x > 0.5, 'second finger does not steal the stick (x still follows finger 1)'); c.cancel(); const r2 = c.read(0, t([])); ok(r2.x === 0 && !c.state.stick, 'cancel() frees the stick'); }
console.log(bad ? `${bad} FAILED` : 'touch tests ok'); process.exit(bad ? 1 : 0);
