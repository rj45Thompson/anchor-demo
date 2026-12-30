// node arcade/chars.test.mjs: the numbers a new character travels by
import {CHARS, CHAR0, packFace, unpackFace, isChar} from './chars.js'; import fs from 'node:fs';
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
for (let c = CHAR0; c < CHAR0 + CHARS.length; c++) for (let f = -Math.PI; f <= Math.PI; f += 0.01) { const sent = +(+packFace(f, c).toFixed(2)).toFixed(2), u = unpackFace(sent, 4); ok(u.ch === c, `character ${c} at ${f.toFixed(2)} arrives as ${u.ch}`); ok(Math.abs(Math.sin(sent) - Math.sin(f)) < 0.05 && Math.abs(Math.cos(sent) - Math.cos(f)) < 0.05, 'an old page faces the same way'); }
for (const f of [-3.14, 0, 3.14, 1.5]) ok(unpackFace(f, 7).ch === 7 && unpackFace(+packFace(f, 7).toFixed(2), 7).ch === 7, 'a hero stays that hero');
ok(!isChar(21) && !isChar(CHAR0 + CHARS.length), 'range'); ok(new Set(CHARS.map((c) => c.id)).size === CHARS.length, 'ids are unique');
for (const c of CHARS) { const p = new URL(c.file + '.glb', import.meta.url); ok(fs.existsSync(p) && fs.statSync(p).size < 1.5e6, c.id + ' file is there and under 1.5 MB'); }
{ const {AVATARS, LEFT_OUT} = await import('./profile.js'); const at = (id) => CHAR0 + CHARS.findIndex((c) => c.id === id);
  ok(AVATARS.slice(0, 1)[0] === at('sprout-red') && AVATARS.indexOf(at('mags')) > AVATARS.indexOf(at('daisy')) && AVATARS.indexOf(at('show-host')) > AVATARS.indexOf(at('suit')) && AVATARS.indexOf(at('mags')) < AVATARS.indexOf(at('mole')), 'picker: cute first, then kids, TOUGH, SHOW, silly');
  ok(['mags', 'dez', 'wren', 'nana-bea', 'butcher', 'suit', 'show-host', 'show-hostess', 'show-red', 'show-blue'].every((id) => AVATARS.includes(at(id))) && !AVATARS.includes(at('coach')) && LEFT_OUT.join() === 'coach', 'picker: the crew and the show people can be picked, Coach is left out');
  for (const c of CHARS) ok(fs.existsSync(new URL('./avatars/' + c.id + '.webp', import.meta.url)), c.id + ' has its portrait'); }
console.log(bad ? 'FAIL chars' : 'ok   chars: ' + CHARS.length); process.exit(bad ? 1 : 0);
