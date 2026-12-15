// The Blueprint page's graph is read from core.js, not drawn by hand: these tests hold it to the code.
//   node --test shatterbelt/test/blueprint.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Game, Input } from '../core.js';
import { extractGraph, layout, watch, humanize, HIDE_WIRES_FROM } from '../blueprint_graph.js';

const src = readFileSync(new URL('../core.js', import.meta.url), 'utf8');
const graph = extractGraph(src);

test('every node is a real method of Game, and the main loop reaches the whole graph', () => {
  assert.ok(graph.nodes.size >= 20);
  for (const id of graph.nodes.keys()) assert.equal(typeof Game.prototype[id], 'function', id);
  assert.deepEqual(graph.nodes.get('step').calls, ['handleInput', 'update', 'wrapAll', 'collide', 'flush', 'checkGameOver']);
});
test('every wire is a call written in the source, between two nodes', () => {
  for (const w of graph.wires) {
    assert.ok(graph.nodes.has(w.from) && graph.nodes.has(w.to));
    const body = graph.sourceOf(w.from).text;
    assert.ok(body.includes('this.' + w.to + '('), `${w.from} calls ${w.to}`);
  }
  assert.ok(!graph.wires.some((w) => w.from === HIDE_WIRES_FROM));
});
test('the layout gives every node a place, callees to the right of their callers, no two boxes overlapping', () => {
  const L = layout(graph), ids = [...graph.nodes.keys()];
  assert.equal(L.pos.size, ids.length);
  for (const w of graph.wires) assert.ok(L.pos.get(w.to).x > L.pos.get(w.from).x, `${w.from} -> ${w.to}`);
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const a = L.pos.get(ids[i]), b = L.pos.get(ids[j]);
    assert.ok(a.x !== b.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${ids[i]} / ${ids[j]} overlap`);
  }
  assert.ok(humanize('arriveFromHyperspace') === 'Arrive From Hyperspace');
});
test('watching a real game lights the nodes the code runs, and nothing else changes', () => {
  const plain = new Game({ seed: 7 }); for (let i = 0; i < 600; i++) plain.step(i % 5 ? Input.Fire | Input.Thrust : Input.Left);
  const w = watch(Game, graph, () => 0), g = new Game({ seed: 7 });
  for (let i = 0; i < 600; i++) g.step(i % 5 ? Input.Fire | Input.Thrust : Input.Left);
  assert.equal(w.hits.get('step').n, 600);
  assert.equal(w.hits.get('collide').n, 600);
  assert.ok(w.hits.get('fireShipBullet').n > 0, 'the ship fired');
  assert.ok(w.wires.has('step>handleInput') && w.wires.has('handleInput>fireShipBullet'));
  assert.equal(g.score, plain.score); assert.equal(g.steps, plain.steps);   // watching changes nothing the game does
  w.stop();
  assert.ok(!String(Game.prototype.step).includes('stack'), 'the methods are put back');
});
