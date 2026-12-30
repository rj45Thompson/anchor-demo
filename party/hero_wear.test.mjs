// the arcade character is a look only: shared reader, four games opt in, stage wears it only for seat 0 sprout-red when asked
import fs from 'node:fs'; import assert from 'node:assert/strict';
const st = fs.readFileSync(new URL('./stage.js', import.meta.url), 'utf8'), mn = fs.readFileSync(new URL('./main.js', import.meta.url), 'utf8'), vh = fs.readFileSync(new URL('../volley/hero.js', import.meta.url), 'utf8');
assert.ok(fs.existsSync(new URL('../arcade/wear.js', import.meta.url)), 'shared reader');
assert.ok(/from '\.\.\/arcade\/wear\.js'/.test(st) && /from '\.\.\/arcade\/wear\.js'/.test(vh), 'both read it from one place');
assert.ok(!/function savedHeroNumber/.test(vh), 'volley has no copy');
assert.ok(/this\.wearOn && name === 'sprout-red'/.test(st), 'only seat 0 sprout');
assert.ok(/S\.wearOn = !!mod\.hero && isHuman\(0\)/.test(mn), 'only when seat 0 is a person');
for (const g of ['sprint', 'hurdle', 'redlight', 'boulder']) assert.ok(/hero: 1,/.test(fs.readFileSync(new URL(`./games/${g}.js`, import.meta.url), 'utf8')), g);
const vw = fs.readFileSync(new URL('../volley/world.js', import.meta.url), 'utf8');
for (const [f, run] of [[st, 'k'], [vw, "'run'"]]) { assert.ok(/transfer\(T, \{ ?clone: \w+ ?\}, g\.animations\.some\(\(a\) => a\.name === [k'run]+\) \? g : mv, g, /.test(f), 'the shared moves go through the arcade converter, a body with its own move keeps it (the sprout run lifts long legs off the ground): ' + run); }
assert.ok(/this\.rings/.test(st) && /rg\.visible = Math\.abs\(w\.rotation\.x\)/.test(st), 'ring hidden while the body tumbles');
console.log('hero_wear ok');
