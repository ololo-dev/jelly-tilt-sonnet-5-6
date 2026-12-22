import assert from 'node:assert/strict';
import test from 'node:test';
import { BODY, area, centre, createBlob, resize, radiusOf, swell } from '../src/core/softbody.js';
import { createWorld } from '../src/core/world.js';
import { BARE, middle, run, span, worldAt } from './helpers.js';

test('a single is a ring of at least twelve sprung points, 1 m across', () => {
  const blob = createBlob(0, 0);
  assert.ok(blob.n >= 12);
  assert.equal(blob.springs.length, 2);
  assert.ok(Math.abs(span(blob.x) - 1) < 1e-9);
  assert.ok(Math.abs(span(blob.y) - 1) < 1e-9);
  assert.ok(Math.abs(area(blob) - Math.PI * BODY.radius ** 2) < 0.02);
});

test('a blob of size n has n times the body: √n metres across', () => {
  for (const n of [2, 4, 6, 9]) {
    const blob = createBlob(0, 0, n);
    assert.ok(Math.abs(span(blob.x) - Math.sqrt(n)) < 0.02);
    assert.ok(Math.abs(area(blob) / area(createBlob(0, 0)) - n) < 0.03 * n);
    assert.ok(Math.abs(blob.pointMass * blob.n - n) < 1e-9);
  }
});

test('a grown blob swells to its new size over a few steps', () => {
  const blob = createBlob(0, 0);
  blob.vx.fill(2);
  resize(blob, 3);
  assert.equal(blob.size, 3);
  assert.ok(blob.n > 20);
  assert.ok(Math.abs(span(blob.x) - 1) < 0.02, 'not at once');
  assert.ok(Math.abs(blob.vx[7] - 2) < 1e-9, 'and keeps its motion');
  swell(blob);
  assert.ok(blob.radius > 0.5 && blob.radius < radiusOf(3));
  for (let i = 0; i < 200; i++) swell(blob);
  assert.equal(blob.radius, radiusOf(3));
});

test('resting, it flattens on the ground and keeps its volume', () => {
  const world = run(createWorld(BARE), 'none', 3);
  const [blob] = world.blobs;
  assert.ok(span(blob.y) < 0.95, 'flattened');
  assert.ok(span(blob.x) > 1.02, 'and widened');
  assert.ok(Math.abs(area(blob) / blob.restArea - 1) < 0.08);
  assert.ok(Math.abs(centre(blob).x - 3) < 0.01, 'starts resting at x = 3');
});

test('a big blob is still soft', () => {
  for (const size of [3, 6]) {
    const world = run(worldAt(4, size), 'none', 2);
    const [blob] = world.blobs;
    assert.ok(span(blob.y) < 0.93 * Math.sqrt(size), 'flattened at rest');
    let flattest = 9;
    const dropped = worldAt(4, size);
    run(dropped, 'both', 0.5);
    run(dropped, 'none', 2, (w) => {
      flattest = Math.min(flattest, span(w.blobs[0].y));
    });
    assert.ok(flattest < 0.75 * Math.sqrt(size), `size ${size} landed at ${flattest}`);
  }
});

test('landing squashes a single hard and it springs back towards round', () => {
  const world = createWorld(BARE);
  world.blobs = [Object.assign(createBlob(4, 4.5), { id: 0 })];
  let flattest = 1;
  run(world, 'none', 1, () => {
    flattest = Math.min(flattest, span(world.blobs[0].y));
  });
  assert.ok(flattest < 0.75, `flattest ${flattest}`);
  run(world, 'none', 2);
  assert.ok(span(world.blobs[0].y) > 0.82);
});

test('leaning on a wall flattens it against the wall', () => {
  const world = createWorld(BARE);
  let narrowest = 1;
  run(world, 'left', 4, () => {
    narrowest = Math.min(narrowest, span(world.blobs[0].x));
  });
  assert.ok(narrowest < 0.85, `narrowest ${narrowest}`);
  assert.ok(Math.min(...world.blobs[0].x) >= -0.001, 'no point goes into the wall');
  assert.ok(middle(world).x > 0);
});

test('no point ends a step under the ground', () => {
  const world = createWorld(BARE);
  run(world, 'right', 6, () => {
    const [blob] = world.blobs;
    for (let i = 0; i < blob.n; i++) if (blob.x[i] <= 8) assert.ok(blob.y[i] >= 2 - 0.03);
  });
});
