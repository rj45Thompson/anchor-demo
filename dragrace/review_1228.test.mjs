// 12-28 core review of Drag Race (reviews-1228/dragrace.md): the faults the page's own code can show in node. One block per review number.
import fs from 'node:fs';
const app = fs.readFileSync(new URL('../dragcars/app.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
let bad = 0; const check = (n, ok) => { console.log((ok ? 'ok   ' : 'FAIL ') + n); if (!ok) bad++; };
const between = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); if (i < 0 || j < 0) throw new Error('not found: ' + a.slice(0, 40)); return app.slice(i, j); };

// ---- 1: RACE AGAIN tapped twice: one load at a time, the newest request runs after it, a failed load leaves nothing behind
{ const src = between('let dragBusy = false', 'function garageHTML');
  const make = () => { const log = [], gates = []; const stubs = { hideLoadFail() { log.push('hide'); }, showLoadFail(e) { log.push('fail:' + e.message); }, console: { error() {} },
      startDragRun: (entry, o) => new Promise((ok, no) => { log.push('run:' + entry.name + (o.n || '')); gates.push({ ok, no }); }) };
    const f = new Function(...Object.keys(stubs), src + '\nreturn { startDrag, state: () => ({ dragBusy, dragNext, dragAdded }) };')(...Object.values(stubs)); return { ...f, log, gates }; };
  const t = make(); const p1 = t.startDrag({ name: 'a' }, { n: 1 }); t.startDrag({ name: 'a' }, { n: 2 }); t.startDrag({ name: 'a' }, { n: 3 });
  check('1: three taps while a race loads start ONE load (' + t.log.join(' ') + ')', t.log.filter((x) => x.startsWith('run:')).length === 1 && t.state().dragBusy);
  t.gates[0].ok(); await new Promise((r) => setTimeout(r, 0));
  check('1: when it is done the newest request runs, once, the middle one is dropped (' + t.log.join(' ') + ')', t.log.filter((x) => x.startsWith('run:')).join() === 'run:a1,run:a3' && t.state().dragBusy);
  t.gates[1].ok(); await p1; await new Promise((r) => setTimeout(r, 0));
  check('1: after the last one the loader is free again', !t.state().dragBusy && t.state().dragNext === null);
  const t2 = make(); const q = t2.startDrag({ name: 'b' }, {}); t2.gates[0].no(new Error('rival file'));
  await q; check('1: a load that fails frees the loader and says so (' + t2.log.join(' ') + ')', !t2.state().dragBusy && t2.log.includes('fail:rival file')); }
check('1: every car group a load adds is remembered and taken out at the next load', /trackView\.scene\.add\(car\.group\); dragAdded\.push\(car\.group\)/.test(app) && /trackView\.scene\.add\(body\.group\); dragAdded\.push\(body\.group\)/.test(app) && /for \(const g of dragAdded\) trackView\.scene\.remove\(g\); dragAdded = \[\]/.test(app));
// ---- 5: Back or Esc within 1.2 s of a buy: START, GAS and SHIFT stay hidden (body.partcam is only taken off by partCamTick, which a new race never runs)
{ const run = between('async function startDragRun', 'const garaged ='), after = app.slice(app.indexOf('async function startDragRun')), at = after.indexOf("document.body.classList.remove('partcam')"), show = after.indexOf("mode = 'show'");
  check("5: startDragRun takes body.partcam off before the new race is shown", at > 0 && show > at && show - at < 400);
  check('5: partCamTick is the only other place that sets or clears it, and it needs r.partCam', (app.match(/classList\.(toggle|remove|add)\('partcam'/g) || []).length === 2 && /function partCamTick\(r, cam, dt\) \{\n  const p = r\.partCam/.test(app)); }
process.exit(bad ? 1 : 0);
