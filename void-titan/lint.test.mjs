// inline-comment-gate (AAA backlog, 2026-12-10): the game is written as long one-line statements, so a "// note" inserted mid-line silently
// comments out every statement after it. Two did on 12-10 (one shipped in f9f1efd and hid hero damage numbers). This refuses a line where code
// follows an inline comment. A planted line must be caught (self-test below), so the gate is known to work.
import {readFileSync,readdirSync} from 'node:fs';
export let fails=0;const ok=(c,m)=>{if(!c){fails++;console.log('FAIL lint:',m)}};
const CODE=/(fx\(S,|\)\{|\}\);|;\s*[a-zA-Z_$.]+\(|=>\{|\bif\(|[A-Za-z_$][\w$.]*\([^()]*\)\s*;|\breturn\b.*;|[A-Za-z_$\]][\w$.\]]*(\+\+|--)\s*;|[A-Za-z_$][\w$.]*\s*[-+*/]?=[^=].*;\s*$)/;   // ++/--/assignments too: fx.js:113 hid p.I.n++ (found 12-10 by the perf study)
export function swallowed(line){const m=/[;})]\s+\/\/ /.exec(line);if(!m)return null;const rest=line.slice(m.index+m[0].length);return CODE.test(rest)?rest:null}
const C=String.fromCharCode(47,47)+' ';   // the planted samples are built so this file does not trip its own walk
ok(swallowed("a();   "+C+"note b();c()")!==null,'self-test: a planted swallowed call is caught');
ok(swallowed("x();   "+C+"planted y();")!==null,'self-test: a lone swallowed call is caught (lint-more, 12-10: the old pattern let this through)');
ok(swallowed("a();   "+C+"the sim gives fx 'k' a hold")===null,'self-test: a plain note passes');
ok(swallowed("a();   "+C+"note dead particles drop outp.I.n++;")!==null,'self-test: a swallowed increment is caught (fx.js:113, 12-10)');
// lint-more (AAA backlog, 12-10): walk every .js/.mjs under void-titan (server/, mods-relay/, the tests too), not only the top folder
const SKIP=new Set(['node_modules','.wrangler','polish']);
const walk=d=>readdirSync(new URL(d,import.meta.url),{withFileTypes:true}).flatMap(e=>e.isDirectory()?(SKIP.has(e.name)?[]:walk(d+e.name+'/')):/\.m?js$/.test(e.name)?[d+e.name]:[]);
export const FILES=walk('./');
ok(FILES.includes('./server/worker.js')&&FILES.includes('./mods-relay/src/worker.js')&&FILES.includes('./sim.test.mjs'),'self-test: the walk reaches server/, mods-relay/ and the tests');
let n=0;for(const f of FILES){const lines=readFileSync(new URL(f,import.meta.url),'utf8').split('\n');
 lines.forEach((l,i)=>{n++;const r=swallowed(l);ok(r===null,`${f}:${i+1} code after an inline comment is commented out: ${r&&r.slice(0,90)}`)})}
if(!fails)console.log('PASS lint: no code hidden behind an inline comment ('+FILES.length+' files, '+n+' lines)');
