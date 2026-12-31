// the clutch blinks when it has something to ask: press it, or let it go (the owner, 12-31)
import assert from 'node:assert/strict'; import {clutchCue} from '../dragcars/drag_sim.js';
const c = o => clutchCue({gear: 1, depth: 0, green: null, shift: false, done: false, ...o});
assert.equal(c({gear: 0}), 'in', 'neutral, clutch up: press');
assert.equal(c({gear: 0, depth: 1}), null, 'pressed: quiet');
assert.equal(c({}), 'in', 'first gear before the green, clutch up: press');
assert.equal(c({depth: .5}), 'in', 'half way is not enough');
assert.equal(c({depth: 1}), null, 'held down before the green: quiet');
assert.equal(c({depth: 1, green: 3}), 'out', 'green: let go');
assert.equal(c({green: 3}), null, 'driving, clutch up: quiet');
assert.equal(c({green: 3, shift: true}), 'in', 'shift light: press');
assert.equal(c({green: 3, shift: true, depth: 1}), null, 'pressed at the light: quiet until the gear is in');
assert.equal(c({gear: 2, green: 3, depth: 1}), 'out', 'second gear in: let go');
assert.equal(c({gear: 0, green: 3}), 'in', 'lost in neutral: press');
assert.equal(c({green: 3, shift: true, done: true}), null, 'after the line: quiet');
assert.equal(c({green: 3, shift: true, depth: .5}), null, 'letting go at the launch, revs flare: never PRESS against the hand');
console.log('clutch cue: 13 ok');
