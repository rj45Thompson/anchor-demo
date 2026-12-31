// node core/punch/shake.test.mjs
import { Shake } from './shake.js';
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL ' + m); } };
const cam = () => { const c = { off: null, sets: 0, setViewOffset(...a) { c.off = a; c.sets++; }, clearViewOffset() { c.off = null; } }; return c; };
{ const s = new Shake(), c = cam(); let drawn = 0; s.draw(c, 800, 400, 1 / 60, () => { drawn++; ok(c.off === null, 'at rest the camera is not touched'); }); ok(drawn === 1 && c.sets === 0, 'at rest it only draws'); }
{ const s = new Shake(), c = cam(); s.add(10); let far = 0, t = 0, end = 0; while (t < 1) { t += 1 / 60; s.draw(c, 800, 400, 1 / 60, () => { if (c.off) { far = Math.max(far, Math.hypot(c.off[2], c.off[3])); end = t; } }); ok(c.off === null, 'after the picture the camera is as before'); } ok(far > 4 && far <= 11, 'the swing is about what was asked (' + far.toFixed(1) + ' px)'); ok(end < 0.3, 'it is over after 0.28 s (' + end.toFixed(2) + ')'); }
{ const s = new Shake({ most: 16 }); for (let i = 0; i < 50; i++) s.add(12); ok(s.px === 12, 'hits in one moment do not add up'); s.add(99); ok(s.px === 16, 'never over the limit'); s.add(3); ok(s.px === 16, 'a small one does not weaken a big one'); }
{ const s = new Shake(), c = cam(); s.add(8); try { s.draw(c, 8, 4, 0.01, () => { throw new Error('x'); }); } catch { /* the game's own error */ } ok(c.off === null, 'a failing picture leaves the camera clean'); }
console.log(`shake: ${n} checks, ${bad} failed`); process.exit(bad ? 1 : 0);
