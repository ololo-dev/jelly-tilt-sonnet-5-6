// The four things in the way: what each does to a single and to a grown jelly.
import assert from 'node:assert/strict';
import test from 'node:test';
import { HOLDS } from '../src/core/replay.js';
import { centre, velocity } from '../src/core/softbody.js';
import { KINDS, kindsIn, placeThings } from '../src/core/things/index.js';
import { deckAt, progress, surfaceAt } from '../src/core/things/ferry.js';
import { createWorld, grounded, step } from '../src/core/world.js';
import { LEVELS, blobAt, middle, run, sizes } from './helpers.js';

const [, , TERRACES, LEDGES, BRAMBLES, FALLS] = LEVELS;

// A flat field with these things on it.
const field = (things, extra) => ({
  id: 9,
  name: 'Field',
  ground: [[0, 14], [0, 2], [30, 2], [30, 14]],
  start: 2,
  flag: 28,
  berries: [],
  walkthrough: [],
  things,
  ...extra,
});

// A world with one blob put down at x, its middle at y if given.
function put(level, x, size = 1, y = undefined) {
  const world = createWorld(level);
  world.blobs = [blobAt(world, x, size, y)];
  return world;
}

// The events of one kind over some seconds, and the highest the first blob got.
function watch(world, seconds, type, hold = 'none') {
  const seen = { events: [], highest: -Infinity };
  run(world, hold, seconds, () => {
    seen.events.push(...world.events.filter((event) => event.type === type));
    if (world.blobs.length) seen.highest = Math.max(seen.highest, middle(world).y);
  });
  return seen;
}

const SPRING = { kind: 'spring', x: 9, width: 2, kick: 6 };

test('a spring throws a single and a grown jelly by the same rule', () => {
  for (const size of [1, 5]) {
    const { events, highest } = watch(put(field([SPRING]), 10, size), 1, 'bounce');
    assert.equal(events[0].speed, 6, `size ${size} got the spring's own kick`);
    assert.ok(highest > 3.8, `size ${size} rose to ${highest}`);
  }
});

test('the faster a jelly comes down on a spring, the higher it goes, up to a limit', () => {
  const speedFrom = (y) => watch(put(field([SPRING]), 10, 1, y), 4, 'bounce').events[0].speed;
  assert.ok(speedFrom(7) > speedFrom(5));
  assert.equal(speedFrom(30), 11);
  assert.equal(speedFrom(7), speedFrom(7));
});

const WIND = { kind: 'wind', x: 8, width: 4, height: 5, force: [0, 17] };

test('wind lifts a single and only rocks a heavy jelly', () => {
  const lift = (size) => watch(put(field([WIND]), 10, size), 3, 'hit').highest - (2 + 0.5 * Math.sqrt(size));
  assert.ok(lift(1) > 3, `a single rose ${lift(1)}`);
  assert.ok(lift(4) < 0.3, `four rose ${lift(4)}`);
});

test('a sideways wind carries what is in it', () => {
  const world = put(field([{ kind: 'wind', x: 6, width: 10, height: 3, force: [12, 0] }]), 8);
  run(world, 'none', 1.5);
  assert.ok(middle(world).x > 9.5);
});

const THORNS = { kind: 'thorns', x: 9, width: 2 };

test('thorns cost a grown jelly one single and throw it off', () => {
  const world = put(field([THORNS]), 10, 4);
  const { events } = watch(world, 0.3, 'prick');
  assert.equal(events.length, 1, 'sore for a moment, so pricked once');
  assert.deepEqual([sizes(world), world.lost], [[3], 1]);
  run(world, 'none', 3);
  assert.ok(world.blobs[0].size < 3, 'and again for as long as it stays');
});

test('thorns burst a single, and the last one starts the level over', () => {
  const world = put(field([THORNS]), 10);
  const { events } = watch(world, 0.1, 'over');
  assert.equal(events.length, 1);
  assert.deepEqual([world.blobs.length, middle(world).x.toFixed(1)], [1, '2.0']);
});

const PLANK = { kind: 'ferry', from: [8, 2], to: [16, 2], width: 3, travel: 4, wait: 2 };

test('a ferry rests at each end and travels between them', () => {
  const [ferry] = placeThings([{ ...PLANK, travel: 3 }], () => 0);
  assert.deepEqual([0, 2, 3.5, 5, 7, 8.5, 10].map((t) => progress(ferry, t)), [0, 0, 0.5, 1, 1, 0.5, 0]);
  assert.equal(deckAt(ferry, 6).x, 16);
  assert.equal(surfaceAt({ x: 0, y: 1, width: 3 }, 1.5).y, 1);
  assert.ok(surfaceAt({ x: 0, y: 1, width: 3 }, 0.05).nx > 0, 'the near lip faces inwards');
  assert.ok(surfaceAt({ x: 0, y: 1, width: 3 }, 2.95).nx < 0, 'and so does the far one');
});

test('a ferry carries a single and a grown jelly over a pit', () => {
  const level = field([{ ...PLANK, offset: 1 }], { pits: [[11, 16]] });
  for (const size of [1, 4]) {
    const world = put(level, 9.5, size);
    run(world, 'none', 6);
    assert.ok(middle(world).x > 16 && middle(world).y > 2, `size ${size} rode to ${middle(world).x}`);
    assert.equal(world.lost, 0);
  }
});

test('tilting rolls a jelly off a ferry that a level world keeps it on', () => {
  const still = { ...PLANK, to: [8, 2], width: 3 };
  const riding = put(field([{ ...PLANK, offset: 1 }]), 9.5);
  run(riding, 'none', 6);
  const { x } = middle(riding);
  assert.ok(x > 16 && x < 19, `still aboard at the far end: ${x}`);
  const tilted = put(field([still], { pits: [[8, 11]] }), 9.5, 1, 2.5);
  run(tilted, 'right', 2);
  assert.ok(middle(tilted).x > 11, 'rolled off');
});

test('a bump works from the deck of a ferry', () => {
  const world = put(field([PLANK]), 9.5);
  run(world, 'none', 0.5);
  assert.ok(grounded(world.blobs[0]));
  run(world, 'both', 0.5);
  run(world, 'none', 0.2);
  assert.ok(velocity(world.blobs[0]).y > 2);
});

test('a lift coming down slips past a jelly under it, then takes it up', () => {
  const lift = { kind: 'ferry', from: [9, 2], to: [9, 6], width: 3, travel: 2, wait: 2, offset: 4 };
  const world = put(field([lift]), 10.5);
  let fastest = 0;
  let highest = 0;
  run(world, 'none', 8, () => {
    const v = velocity(world.blobs[0]);
    fastest = Math.max(fastest, Math.hypot(v.x, v.y));
    highest = Math.max(highest, middle(world).y);
  });
  assert.ok(fastest < 3.5, `never flung: ${fastest}`);
  assert.ok(highest > 6, `ridden up to ${highest}`);
});

test('one more of a kind is one more entry in the level', () => {
  const two = put(field([SPRING, { ...SPRING, x: 16 }]), 17);
  assert.equal(watch(two, 1, 'bounce').events[0].thing, 1);
  assert.deepEqual(kindsIn(field([SPRING, SPRING])), ['spring']);
  assert.deepEqual(kindsIn(field(undefined)), []);
});

test('levels 3 to 6 each bring in one new thing of their own', () => {
  assert.deepEqual(LEVELS.slice(0, 6).map(kindsIn), [[], [], ['spring'], ['wind'], ['thorns'], ['ferry']]);
  assert.deepEqual(Object.keys(KINDS).sort(), ['ferry', 'spring', 'thorns', 'wind']);
});

test('without its springs, wind or ferries a level cannot be crossed', () => {
  for (const level of [TERRACES, LEDGES, FALLS]) {
    const world = createWorld({ ...level, things: [] });
    for (let i = 0; i < 120 * 60; i++) step(world, i % 600 < 60 ? HOLDS.both : HOLDS.right);
    assert.ok(!world.finished, level.name);
  }
});

test('the brambles cannot be rolled through for free', () => {
  const world = createWorld(BRAMBLES);
  run(world, 'right', 15);
  assert.ok(world.lost >= 2);
});

test('the first spring and the first vent are met before anything depends on them', () => {
  for (const [level, x] of [[TERRACES, 8.7], [LEDGES, 7.3]]) {
    const world = put(level, x);
    run(world, 'none', 3);
    assert.ok(middle(world).y > 1.9 && world.lost === 0, level.name);
    assert.ok(centre(world.blobs[0]).x < 20);
  }
});
