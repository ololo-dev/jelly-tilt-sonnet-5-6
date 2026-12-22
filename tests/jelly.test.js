// Eating, splitting, gathering, losing: what Dollop's body goes through.
import assert from 'node:assert/strict';
import test from 'node:test';
import { findRoom } from '../src/core/actions.js';
import { TOUCH, reaches, touching } from '../src/core/crowd.js';
import { buildGeometry, isSolid } from '../src/core/level.js';
import { centre, createBlob } from '../src/core/softbody.js';
import { remaining } from '../src/core/world.js';
import { BARE, HOLLOW, MEADOW, middle, run, sizes, worldWith } from './helpers.js';

const SPLIT = { split: true };
const GATHER = { gather: true };

test('a berry is eaten when a blob touches it, and that blob grows by one', () => {
  const world = worldWith(MEADOW, [[9.5, 1]]);
  assert.equal(world.eaten, 0);
  assert.equal(world.berries.length, 5);
  assert.deepEqual([world.berries[0].x, world.berries[0].y], [11, 1.75]);
  const events = [];
  run(world, 'right', 1.5, (w) => events.push(...w.events.filter((e) => e.type === 'eat')));
  assert.equal(world.eaten, 1);
  assert.ok(world.berries[0].eaten);
  assert.deepEqual(sizes(world), [2]);
  assert.equal(events.length, 1);
});

test('a berry may be given a height of its own', () => {
  const world = worldWith({ ...BARE, berries: [[4, 7]] }, [[4, 1]]);
  assert.deepEqual([world.berries[0].y, world.eaten], [7, 0]);
});

test('split bursts every blob into as many singles as its size', () => {
  const world = worldWith(BARE, [[5, 4], [12, 1], [24, 3]]);
  const before = remaining(world);
  run(world, 'none', 1 / 120, null, SPLIT);
  assert.deepEqual(sizes(world), Array(8).fill(1));
  assert.equal(remaining(world), before);
  // A held key splits once, not again and again.
  run(world, 'none', 0.5, null, SPLIT);
  assert.equal(world.blobs.length, 8);
});

test('singles do not sit inside one another, and each rolls on its own', () => {
  const world = worldWith(BARE, [[5, 6]]);
  run(world, 'none', 1 / 120, null, SPLIT);
  const apart = () => {
    const c = world.blobs.map(centre);
    return Math.min(...c.flatMap((p, i) => c.slice(i + 1).map((q) => Math.hypot(p.x - q.x, p.y - q.y))));
  };
  assert.ok(apart() > 0.9, `at once: ${apart()}`);
  run(world, 'none', 3);
  assert.ok(apart() > 0.75, `after settling: ${apart()}`);
  const before = world.blobs.map((blob) => centre(blob).x);
  run(world, 'right', 1);
  world.blobs.forEach((blob, i) => assert.ok(centre(blob).x > before[i], 'all roll right'));
});

test('singles that touch join while gather is held, and sizes add up', () => {
  const world = worldWith(BARE, [[4, 1], [5.02, 1], [6.04, 1]]);
  run(world, 'none', 0.5);
  assert.equal(world.blobs.length, 3, 'not without the key');
  const x = world.blobs.reduce((sum, blob) => sum + centre(blob).x, 0) / 3;
  // They roll alike, and close up against the end wall.
  run(world, 'left', 5, null, GATHER);
  assert.deepEqual(sizes(world), [3]);
  assert.ok(middle(world).x < x);
});

test('singles that are apart stay apart until the tilt brings them together', () => {
  const world = worldWith(BARE, [[1.5, 1], [6, 1]]);
  run(world, 'none', 1, null, GATHER);
  assert.equal(world.blobs.length, 2);
  run(world, 'left', 5, null, GATHER);
  assert.deepEqual(sizes(world), [2]);
});

test('once the gather key is let go nothing more joins', () => {
  const world = worldWith(BARE, [[4, 1], [5.5, 1]]);
  run(world, 'none', 0.2, null, GATHER);
  run(world, 'left', 5);
  assert.equal(world.blobs.length, 2);
  assert.ok(touching(...world.blobs), 'though they touch');
});

test('blobs push each other apart', () => {
  const world = worldWith(BARE, [[1, 1], [2.1, 1]]);
  run(world, 'left', 4);
  const [a, b] = world.blobs.map((blob) => centre(blob).x).sort((p, q) => p - q);
  assert.ok(b - a > 0.7, `${a} ${b}`);
});

test('touching and reaching measure from the outline', () => {
  const a = createBlob(0, 0);
  assert.ok(reaches(a, 0, 0, 0));
  assert.ok(reaches(a, 0.6, 0, 0.11));
  assert.ok(!reaches(a, 0.6, 0, 0.05));
  assert.ok(touching(a, createBlob(1 + TOUCH / 2, 0)));
  assert.ok(!touching(a, createBlob(1.3, 0)));
  assert.ok(!touching(a, createBlob(9, 0)));
});

test('room is looked for around solids, never inside or beyond them', () => {
  const geometry = buildGeometry(HOLLOW);
  const spot = findRoom(geometry, 0.1, 2.3, 0.5);
  assert.ok(spot.x >= 0.4 && !isSolid(geometry, spot.x, spot.y));
  assert.equal(findRoom(geometry, 22.5, 3.6, 1.3, [], 0.4), null);
});

test('singles under a low roof do not gather into something that cannot fit', () => {
  const world = worldWith(HOLLOW, [[22, 1], [22.95, 1], [23.9, 1]]);
  run(world, 'none', 1, null, GATHER);
  assert.ok(world.blobs.every((blob) => blob.size <= 2), `${sizes(world)}`);
});

test('singles roll through the squeeze', () => {
  const world = worldWith(HOLLOW, [[19, 1], [20.2, 1]], { opened: [0] });
  run(world, 'right', 3);
  assert.ok(world.blobs.every((blob) => centre(blob).x > 24.5));
});

test('a blob of size 3 or more does not fit, however hard the world is tilted', () => {
  for (const size of [3, 4, 7]) {
    const world = worldWith({ ...HOLLOW, berries: [] }, [[18, size]]);
    let furthest = 0;
    const watch = (w) => {
      furthest = Math.max(furthest, middle(w).x);
    };
    run(world, 'right', 5, watch);
    for (let i = 0; i < 3; i++) {
      run(world, 'both', 0.5, watch);
      run(world, 'right', 1.5, watch);
      run(world, 'left', 1, watch);
      run(world, 'right', 2.5, watch);
    }
    assert.ok(furthest < 21.2, `size ${size} got to ${furthest}`);
  }
});

test('a blob that falls 10 m below the lowest ground is lost', () => {
  const world = worldWith({ ...HOLLOW, berries: [] }, [[43, 1, 4], [3, 2]]);
  let lost = null;
  run(world, 'none', 3, (w) => {
    lost ??= w.events.find((e) => e.type === 'lost') ?? null;
  });
  assert.ok(lost.y < 1.8 - 10);
  assert.equal(world.lost, 1);
  assert.equal(remaining(world), 2);
});

test('when the last blob is lost the level starts over', () => {
  const pit = worldWith(HOLLOW, [[3, 1]]);
  pit.blobs = [Object.assign(createBlob(43, -20), { id: 9 })];
  pit.eaten = 2;
  run(pit, 'none', 1 / 120);
  assert.equal(pit.events.at(-1).type, 'over');
  assert.deepEqual([pit.steps, pit.lost, pit.eaten, remaining(pit)], [0, 0, 0, 1]);
  assert.ok(Math.abs(middle(pit).x - HOLLOW.start) < 0.01);
});

test('a lost blob after one has arrived still finishes the level', () => {
  const world = worldWith(HOLLOW, [[3, 1]]);
  world.arrived = 2;
  world.blobs = [Object.assign(createBlob(43, -20), { id: 9 })];
  run(world, 'none', 1 / 120);
  assert.ok(world.finished);
  assert.equal(world.arrived, 2);
});

test('only one blob heavy enough presses the plate and opens the gate', () => {
  const singles = worldWith(HOLLOW, [[29.6, 1], [30.7, 1], [31.8, 1]]);
  run(singles, 'none', 1);
  assert.equal(singles.opened.size, 0);
  const world = worldWith({ ...HOLLOW, berries: [] }, [[31, 6]]);
  assert.deepEqual([...world.opened], [0]);
  run(world, 'right', 3);
  assert.ok(middle(world).x > 34);
});

test('a big blob cannot roll across the pit, and a bump takes it over', () => {
  const level = { ...HOLLOW, berries: [] };
  const rolls = worldWith(level, [[35, 7]], { opened: [0] });
  let over = false;
  run(rolls, 'right', 9, (w) => {
    over ||= w.events.some((e) => e.type === 'over');
  });
  assert.ok(over);
  const bumps = worldWith(level, [[35, 7]], { opened: [0] });
  while (middle(bumps).x < 38.6) run(bumps, 'right', 1 / 120);
  run(bumps, 'both', 0.55);
  run(bumps, 'right', 2);
  assert.ok(bumps.arrived === 7 || middle(bumps).x > 46);
});

test('the ledge of level 2 needs a bump', () => {
  const world = worldWith(HOLLOW, [[2.5, 1]]);
  let furthest = 0;
  for (const back of [0, 1.5, 3]) {
    run(world, 'left', back);
    run(world, 'right', 6, (w) => {
      furthest = Math.max(furthest, middle(w).x);
    });
  }
  assert.ok(furthest < 7, `${furthest}`);
});
