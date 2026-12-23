// node --test dragstory/ : the story's data against the strip's (USE_CASES.md DS-R2, DS-R4)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CARS, CHAPTERS } from './story.js';
import { CLEAN_CARS, STORY_RIVALS, dragOnly } from '../houseofcars/drag_only.js';

const models = JSON.parse(fs.readFileSync(new URL('../houseofcars/data/models.json', import.meta.url), 'utf8')).models;

test('step 4: each chapter has a rival the strip knows, in the car the slides show', () => {
  for (const c of CHAPTERS) {
    assert.equal(STORY_RIVALS[c.rival].car, c.rivalCar, c.title);
    assert.ok(CLEAN_CARS.includes(c.car) && CLEAN_CARS.includes(c.rivalCar), c.title);
    assert.equal(dragOnly('?drag=only&story=1&vs=' + c.rival).vs, c.rival);
  }
  assert.throws(() => dragOnly('?drag=only&vs=nobody'), /no story rival/);
});
test('step 4: the strip cars have four turning wheels and a picture', () => {
  for (const k of CLEAN_CARS) {
    assert.ok(models[k].skin || models[k].wheels.length === 4, k);   // the generic cars are one whole body
    assert.ok(fs.existsSync(new URL(CARS[k].img, import.meta.url)), k + ' picture');
  }
});
test('step 5: a new car is one the next chapter drives', () => {
  CHAPTERS.forEach((c, i) => { if (c.unlock) assert.equal(CHAPTERS[i + 1].car, c.unlock, c.title); });
});
