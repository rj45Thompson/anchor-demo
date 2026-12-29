// A door frame fades when the player stands in or near it, even when the camera is on the near side of it (the Camera-room door, sideways, 12-29).
// node --test arcade/tests/clearview-near.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import {between} from '../clearview.js';
const door = {x: -10.4, z: 5.5, half: 1.1, h: 3.5};
test('player at the door, camera past the frame: the frame is cleared', () => { assert.equal(between(door, {x: -8.4, z: 4.41}, {x: -8.4, y: 4, z: 4.9}), true); });
test('the next door 3.4 m away is cleared too (its post lay over the picture)', () => { assert.equal(between({...door, x: -5.2}, {x: -8.4, z: 4.41}, {x: -8.4, y: 4, z: 4.9}), true); });
test('a door across the hall is not touched', () => { assert.equal(between({...door, x: 5.2}, {x: -8.4, z: 4.41}, {x: -8.4, y: 4, z: 10}), false); });
test('the old rule still holds: a frame between camera and player fades', () => { assert.equal(between({x: 0, z: 3, half: 1.1, h: 3.5}, {x: 0, z: -8}, {x: 0, y: 4, z: 6}), true); });
