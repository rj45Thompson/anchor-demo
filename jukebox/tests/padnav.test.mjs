//   node jukebox/tests/padnav.test.mjs
import { suite } from "./harness.mjs";
import { REPEAT, createRepeater, nextInDirection, padDirection, stepDirection, stepOrder } from "../js/padnav.js";

const t = suite("padnav");
t.eq("stick right", padDirection([0.9, 0.1]), "right");
t.eq("stick up (negative y)", padDirection([0.1, -0.8]), "up");
t.eq("stick resting", padDirection([0.3, -0.2]), null);
t.eq("d-pad down wins", padDirection([0.9, 0], Object.assign([], { 13: { pressed: true } })), "down");
t.eq("nothing at all", padDirection(), null);

// A menu: a column of three on the left, a big button on the right of the middle one, a row of two along the top.
const boxes = [
  { x: 20, y: 100, w: 200, h: 40 },   // 0 left column
  { x: 20, y: 150, w: 200, h: 40 },   // 1
  { x: 20, y: 200, w: 200, h: 40 },   // 2
  { x: 600, y: 150, w: 200, h: 60 },  // 3 right
  { x: 20, y: 10, w: 80, h: 30 },     // 4 top row
  { x: 300, y: 10, w: 80, h: 30 },    // 5
];
t.eq("down the column", nextInDirection(boxes, boxes[0], "down"), 1);
t.eq("up the column", nextInDirection(boxes, boxes[2], "up"), 1);
t.eq("right from the middle goes to the big button", nextInDirection(boxes, boxes[1], "right"), 3);
t.eq("left from the big button comes back level", nextInDirection(boxes, boxes[3], "left"), 1);
t.eq("up from the top of the column reaches the top row", nextInDirection(boxes, boxes[0], "up"), 4);
t.eq("along the top row", nextInDirection(boxes, boxes[4], "right"), 5);
t.eq("nothing further down", nextInDirection(boxes, boxes[2], "down"), -1);
t.eq("nothing left of the column", nextInDirection(boxes, boxes[1], "left"), -1);

const r = createRepeater();
t.eq("a push steps at once", stepDirection(r, "down", 0), "down");
t.eq("held: not again straight away", stepDirection(r, "down", 0.1), null);
t.eq("held: repeats after the first wait", stepDirection(r, "down", REPEAT.first + 0.01), "down");
t.eq("then faster", stepDirection(r, "down", REPEAT.first + REPEAT.then + 0.02), "down");
t.eq("let go: nothing", stepDirection(r, null, 2), null);
t.eq("pushed again: steps at once", stepDirection(r, "down", 2.01), "down");
t.eq("a new direction steps at once", stepDirection(r, "left", 2.02), "left");
t.eq("next from none is the first", stepOrder(-1, 4, 1), 0);
t.eq("previous from none is the last", stepOrder(-1, 4, -1), 3);
t.eq("next wraps", stepOrder(3, 4, 1), 0);
t.eq("previous wraps", stepOrder(0, 4, -1), 3);
t.eq("nothing to step through", stepOrder(0, 0, 1), -1);
t.done();
