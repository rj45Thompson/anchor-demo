// node severance/tests/fingers.test.mjs
// Two fingers on the glass: the first one owns the stroke. The page's own pointer code (main.js) is run with a stand-in stage.
import fs from 'node:fs';
import { isCircle, Bend } from '../js/gesture.js';
let pass = 0; const bad = [];
const ok = (label, cond, detail = '') => { if (cond) pass++; else bad.push(label + (detail !== '' ? ': ' + detail : '')); };
const main = fs.readFileSync(new URL('../js/main.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const from = main.indexOf("  stage.addEventListener('pointerdown'"), to = main.indexOf("  const nb = $('dev-noise');");
const page = () => {
  const on = {}, listen = (t, f) => (on[t] ||= []).push(f), strokes = [], taps = [], dev = { id: null, down: false, last: null };
  new Function('stage', 'addEventListener', 'dev', 'strokes', 'taps', 'isCircle', 'Bend', `const mode = 'dev', state = 'play', game = { phase: 'fight' }, W = 800, Hpx = 400, touchDevice = true, bend = new Bend(); let drawn = [], downAt = null;
    const stroke = (a, b) => strokes.push([a, b]), stabAt = (x, y) => taps.push([x, y]), throwRing = () => {}, endSwing = () => {}, neckRange = () => false, first = { touch() {} };\n` + main.slice(from, to))({ addEventListener: listen, setPointerCapture() {} }, listen, dev, strokes, taps, isCircle, Bend);
  let t = 0;
  return { dev, strokes, taps, fire(type, id, x, y, isPrimary = id === 1) { for (const f of on[type] || []) f({ pointerId: id, clientX: x, clientY: y, timeStamp: (t += 16), isPrimary }); } };
};
let p = page();
p.fire('pointerdown', 1, 100, 200); p.fire('pointerdown', 2, 700, 200); p.fire('pointermove', 1, 108, 200); p.fire('pointermove', 2, 690, 200);
ok('no cut between two fingers', !p.strokes.some(([a, b]) => Math.hypot(a[0] - b[0], a[1] - b[1]) > 60), JSON.stringify(p.strokes));
p.fire('pointerup', 2, 690, 200);
ok('lifting the second finger leaves the first one down', p.dev.down);
p.fire('pointermove', 1, 180, 200);
ok('and it still cuts', p.strokes.length > 0);
p.fire('pointerup', 1, 180, 200);
ok('lifting the first ends the stroke', !p.dev.down);
p.fire('pointerdown', 3, 50, 50, true); p.fire('pointerup', 3, 50, 50);
ok('the next finger works, and a tap is a tap', p.taps.length === 1 && !p.dev.down);
p = page(); p.fire('pointerdown', 1, 10, 10); p.fire('pointerdown', 7, 300, 100, true); p.fire('pointermove', 7, 380, 100);
ok('a finger that was lost does not lock the glass', p.strokes.length === 1 && p.strokes[0][0][0] === 300);
console.log(`fingers: ${pass + bad.length} checks, ${bad.length} failed.`); for (const b of bad) console.log('FAIL ' + b);
process.exit(bad.length ? 1 : 0);
