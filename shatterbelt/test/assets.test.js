// Every picture, model and sound the game ships has a named source with a licence that allows it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const json = path => JSON.parse(read(path));
const shipped = (dir = 'assets') => readdirSync(new URL(`${dir}/`, root), { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? shipped(`${dir}/${e.name}`) : [`${dir}/${e.name}`]);
const MODELS = ['ship', 'hunter', 'rock1', 'rock2', 'rock3'];

test('every model is a CC0 Meshy community model, credited with its page on the site', () => {
  const page = read('index.html');
  for (const set of ['pc', 'phone']) {
    const manifest = json(`assets/models/${set}/models.json`);
    assert.deepEqual(Object.keys(manifest.models).sort(), [...MODELS].sort());
    for (const [name, m] of Object.entries(manifest.models)) {
      assert.equal(m.licence, 'CC0', `${set} ${name}`);
      assert.match(m.url, /^https:\/\/www\.meshy\.ai\/posts\//, `${set} ${name}`);
      assert.ok(page.includes(m.url) && page.includes(m.author), `the page credits ${name}`);
    }
  }
});

test('the phone models are lighter than the desktop ones', () => {
  const size = set => shipped(`assets/models/${set}`).reduce((sum, f) => sum + statSync(new URL(f, root)).size, 0);
  assert.ok(size('phone') < size('pc') / 2, `${size('phone')} against ${size('pc')}`);
  assert.ok(size('pc') < 2e6, `desktop models ${size('pc')} bytes`);
});

test('every shipped file is a model or a CC0 sound listed in ASSETS.md; nothing of unclear origin is left', () => {
  const listed = read('ASSETS.md');
  for (const file of shipped()) {
    if (file.startsWith('assets/models/')) continue;
    assert.ok(file.startsWith('assets/sound/') && listed.includes(`\`${file.split('/').pop()}\``), `${file} has no listed source`);
  }
  assert.doesNotMatch(read('index.html') + read('render.js') + read('audio.js'), /SpaceShooter|Star Fighter|starfighter|gen_asteroid/);
});
