// The arcade hero in Saltwater Slam: saved number -> file, and every fallback to the kid. node volley/hero.test.mjs
import {existsSync, readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {CHARS, CHAR0} from '../arcade/chars.js';
import {SUPPORTED, FIT, heroOf, heroById, savedHeroNumber, savedHero} from './hero.js';

let bad = 0;
const check = (c, what) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + what); };
const num = (id) => CHAR0 + CHARS.findIndex((c) => c.id === id);
const store = (o) => ({getItem: (k) => (k === 'brp-save' ? (typeof o === 'string' ? o : JSON.stringify(o)) : null)});

for (const id of SUPPORTED) {
  const h = heroOf(num(id));
  check(h && h.id === id, `${id}: number ${num(id)} gives the hero`);
  check(h && existsSync(fileURLToPath(h.url)), `${id}: its file exists (${h && h.url.split('/').slice(-3).join('/')})`);
  const f = FIT[id];
  check(f && f.size > 0.8 && f.size < 1.8 && f.reach >= 1 && f.reach <= 1.6 && f.arm >= 1 && f.arm <= 2.2 && Math.abs(f.lift) < 0.3, `${id}: fit numbers are sane`);
  check(heroById(id) && heroById(id).url === h.url, `${id}: heroById agrees`);
}
check(SUPPORTED.length === 20 && heroOf(num('sprout-red')).url.endsWith('party/shared/models/lo/sprout-red.glb'), 'the tomato comes from the party models');
for (const id of ['octopus', 'axolotl', 'miner', 'mole', 'robot', 'mags', 'dez', 'show-host'])
  check(heroOf(num(id)) === null, `${id}: unsupported, the kid stays (no error)`);
for (const n of [-1, 0, 99, 100 + CHARS.length, 1e9, 1.5, NaN, null, undefined, '106', {}, []])
  check(heroOf(n) === null, `a broken number ${JSON.stringify(n)} gives the kid`);
check(Object.keys(FIT).every((k) => SUPPORTED.includes(k)) && SUPPORTED.every((k) => FIT[k]), 'every supported hero has a fit row and no other');

check(savedHeroNumber(store({picks: {avatar: 106}})) === 106, 'a save with the key gives the number');
check(savedHero(store({picks: {avatar: 106}})).id === 'teddy', 'save -> teddy');
check(savedHero(store({picks: {hero: 3, avatar: null}})) === null, 'a save without the key (null) gives the kid');
check(savedHero(store({picks: {hero: 3}})) === null, 'a save with no avatar field gives the kid');
check(savedHero(store({})) === null, 'a save with no picks gives the kid');
check(savedHero(store('{not json')) === null, 'an unreadable save gives the kid');
check(savedHero(store({picks: {avatar: 'teddy'}})) === null, 'a text where the number goes gives the kid');
check(savedHero(store({picks: {avatar: 7}})) === null, 'a Void Titan number (below 100) gives the kid');
check(savedHero({getItem: () => null}) === null, 'no save at all gives the kid');
check(savedHero({getItem: () => { throw new Error('blocked'); }}) === null, 'blocked storage gives the kid, no throw');
const tab = (v) => ({getItem: (k) => (k === 'arcade.wear' ? v : null)});
check(savedHero(store({picks: {}}), tab(String(num('frog')))).id === 'frog', 'a visitor without a profile keeps the character of this tab');
check(savedHero(store({picks: {avatar: num('teddy')}}), tab(String(num('frog')))).id === 'teddy', 'the saved choice wins over the tab');
check(savedHero(store({picks: {avatar: 7}}), tab(String(num('frog')))) === null, 'a chosen Void Titan hero is not swapped for the tab character');
for (const v of ['', 'frog', '1e3', '-1', null]) check(savedHero(store({}), tab(v)) === null, `a broken tab value ${JSON.stringify(v)} gives the kid`);
const prof = readFileSync(new URL('../arcade/profile.js', import.meta.url), 'utf8'), lob = readFileSync(new URL('../arcade/lobby.js', import.meta.url), 'utf8');
check(/save\.data\.picks\.avatar = pick/.test(prof) && /'arcade\.wear', pick/.test(prof) && /'arcade\.wear', c/.test(lob), 'the arcade still writes the two places this file reads');
check(savedHero() === null, 'no storage object at all (node) gives the kid, no throw');

for (const id of ['sprout-yellow', 'sprout-green', 'sprout-blue', 'usagi', 'neko', 'kitsune', 'tanuki', 'runner-red', 'runner-blue', 'runner-green', 'runner-yellow']) check(heroOf(num(id)) && heroOf(num(id)).id === id, `${id}: now worn`);
console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
