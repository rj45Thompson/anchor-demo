import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The castle model came standing on its own lawn, whose grass clipped through the walls and over the road.
test('the castle the game loads has no lawn under it', () => {
  const src = readFileSync(new URL('../render/scene.js', import.meta.url), 'utf8');
  const file = /castle: '([^']+)'/.exec(src)[1];
  const b = readFileSync(new URL(`../assets/models/${file}.glb`, import.meta.url));
  const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
  const tris = j.meshes.flatMap((m) => m.primitives).reduce((n, p) => n + j.accessors[p.indices].count / 3, 0);
  assert.ok(tris > 10000 && tris < 20000, `${file}: ${tris} triangles (the masonry is about 17,000; with the lawn it is 30,000)`);
});
