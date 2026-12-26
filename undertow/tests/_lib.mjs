// helpers: read the SHIPPED files in AD and cut out the functions under test (nothing in AD is changed)
import {readFileSync} from 'node:fs';
export const AD = new URL('../../', import.meta.url).pathname.slice(1);
export const url = (p) => 'file:///' + AD + p;
export const src = (p) => readFileSync(AD + p, 'utf8').replace(/\r/g, '');
export const line = (p, start) => { const l = src(p).split('\n').find((x) => x.trimStart().startsWith(start)); if (!l) throw new Error('no line: ' + start); return l; };
export const cut = (p, a, b) => { const s = src(p), i = s.indexOf(a); if (i < 0) throw new Error('no start: ' + a); const j = s.indexOf(b, i); if (j < 0) throw new Error('no end: ' + b); return s.slice(i, j + b.length); };
export let bad = 0; export const check = (ok, name, got) => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (got !== undefined ? ' -> ' + got : '')); if (!ok) bad++; };
