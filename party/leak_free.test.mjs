// node party/leak_free.test.mjs -- B146/B145 source checks (the live measurements are the browser leak runs in the report)
import assert from 'node:assert/strict'; import fs from 'node:fs';
const rd = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const st = rd('./stage.js'), fx = rd('./endfx.js'), sm = rd('../kitgames/sumo3d/view3d.js');
assert.match(st, /p\.life <= 0\) \{ this\.root\.remove\(p\.m\); p\.m\.geometry\.dispose\(\)/, 'a spent spark gives its geometry back');
assert.match(st, /o\.isSkinnedMesh && o\.skeleton[^;]*skeleton\.dispose\(\)/, 'clear() frees the bone textures');
assert.match(st, /bg\.isTexture\) \{ bg\.dispose\(\)/, 'clear() frees the sky picture');
assert.match(fx, /x\.parent && x\.parent\.remove\(x\); freeTree\(x\)/, 'end effects are freed, not only unhooked');
assert.match(sm, /bb\.bottom \+ 56/, 'YOU plate moves below the warm-up banner');
console.log('leak_free.test.mjs ok');
