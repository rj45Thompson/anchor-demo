// Prints the frames (1/60 s) per blow from MOVES, the table in FIGHT_REQUIREMENTS.md section A.   node brawler/tests/frames.mjs
import * as C from '../core.js';
console.log('| blow | startup | active | recovery | total | damage | reach | knock-back |');
for (const [k, m] of Object.entries(C.MOVES)) { if (!m.dmg) continue; const su = Math.round(m.a * 60), ac = Math.max(1, Math.round((m.b - m.a) * 60)), re = Math.round((m.dur - m.b) * 60); console.log(`| ${k} | ${su} | ${ac} | ${re} | ${su + ac + re} | ${m.dmg} | ${m.reach} | ${m.kb}${m.down ? ' down' : ''} |`); }
