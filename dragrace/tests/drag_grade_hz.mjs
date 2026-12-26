// drag.js FEEL: PERFECT = up to 0.25 s after the shift light, GOOD up to 0.50 s. The same shifts, only the screen's refresh rate differs.
import {stage, drive, line} from './drag_page.mjs';
const rows = {};
for (const hz of [60, 144, 240]) {
  rows[hz] = {};
  for (const late of [.2, .3, .34, .4]) {
    const r = stage();
    drive(r, {hz, late, until: () => r.run.shifts.length >= 2});
    rows[hz][late + ' s late'] = r.run.shifts[1] && r.run.shifts[1].grade;
  }
}
console.table(rows);
line(rows[60]['0.34 s late'] === 'GOOD', 'control 60 Hz, 2nd gear left 0.34 s after the light: ' + rows[60]['0.34 s late']);
line(rows[240]['0.34 s late'] === 'GOOD', '240 Hz, the same shift: ' + rows[240]['0.34 s late']);
line(JSON.stringify(rows[240]) === JSON.stringify(rows[60]) && JSON.stringify(rows[144]) === JSON.stringify(rows[60]), 'every grade at 144 and 240 Hz is the 60 Hz grade: ' + JSON.stringify(rows[240]));
process.exit(process.exitCode || 0);
