import assert from 'node:assert/strict';
import test from 'node:test';
import { centre, velocity } from '../src/core/softbody.js';
import { DT, RULES, createWorld, distanceToFlag, grounded, step, timeOf } from '../src/core/world.js';
import { BARE, middle, run, worldAt, worldWith } from './helpers.js';

const degrees = (radians) => (radians * 180) / Math.PI;
const near = (a, b, slack = 1e-6) => assert.ok(Math.abs(a - b) <= slack, `${a} is not ${b}`);

test('a held control swings the world to 30 degrees in half a second, and back', () => {
  const world = createWorld(BARE);
  run(world, 'right', 0.25);
  near(degrees(world.tilt), 15);
  run(world, 'right', 0.25);
  near(degrees(world.tilt), 30);
  run(world, 'right', 1);
  near(degrees(world.tilt), 30);
  run(world, 'none', 0.5);
  near(world.tilt, 0);
  run(world, 'left', 0.5);
  near(degrees(world.tilt), -30);
});

test('tilted right, the blob rolls right and gathers speed', () => {
  const world = createWorld(BARE);
  run(world, 'right', 1);
  const early = velocity(world.blobs[0]).x;
  run(world, 'right', 0.8);
  assert.ok(early > 0.5);
  assert.ok(velocity(world.blobs[0]).x > early + 0.5);
});

test('it rolls rather than slides', () => {
  const world = createWorld(BARE);
  const turn = () => Math.atan2(world.blobs[0].y[0] - centre(world.blobs[0]).y, world.blobs[0].x[0] - centre(world.blobs[0]).x);
  const before = turn();
  run(world, 'right', 1.2);
  const travelled = centre(world.blobs[0]).x - 3;
  // Rolling right is turning clockwise, by about distance / radius.
  const turned = ((before - turn() + 4 * Math.PI) % (2 * Math.PI));
  assert.ok(Math.abs(turned - travelled / 0.5) < 0.8, `turned ${turned}, travelled ${travelled}`);
});

test('left alone on level ground it slows and comes to rest', () => {
  const world = createWorld(BARE);
  run(world, 'right', 1.2);
  run(world, 'left', 1.2);
  run(world, 'none', 14);
  assert.ok(Math.abs(velocity(world.blobs[0]).x) < 0.05);
});

test('left alone in the dip it stays in the dip', () => {
  const world = worldAt(15, 1, 1.1);
  for (let i = 0; i < world.blobs[0].n; i++) world.blobs[0].vx[i] = 2.5;
  let left = 99;
  let right = 0;
  run(world, 'none', 20, () => {
    left = Math.min(left, middle(world).x);
    right = Math.max(right, middle(world).x);
  });
  assert.ok(left > 11 && right < 23, `${left}..${right}`);
  assert.ok(centre(world.blobs[0]).x > 14 && centre(world.blobs[0]).x < 20);
});

test('tilting alone never gets it over the ledge, even with a run-up', () => {
  for (const back of [0, 1, 2.5, 4]) {
    const world = worldAt(29.3);
    run(world, 'left', back);
    let furthest = 0;
    run(world, 'right', 8, () => {
      furthest = Math.max(furthest, middle(world).x);
    });
    assert.ok(furthest < 30, `got to ${furthest} after ${back} s back`);
  }
});

function bumpFor(seconds) {
  const world = worldAt(4);
  run(world, 'both', seconds);
  const start = centre(world.blobs[0]).y;
  run(world, 'none', DT);
  const speed = velocity(world.blobs[0]).y;
  let peak = start;
  run(world, 'none', 1, () => {
    peak = Math.max(peak, middle(world).y);
  });
  return { world, speed, rise: peak - start };
}

test('a full charge throws the blob up at 7 m/s', () => {
  const { speed, rise, world } = bumpFor(0.5);
  near(speed, RULES.bumpSpeed, 0.5);
  assert.ok(rise > 1.8 && rise < 2.6, `rise ${rise}`);
  assert.equal(world.bumps, 1);
});

test('a longer hold bumps higher, up to half a second', () => {
  const short = bumpFor(0.15).rise;
  const middle = bumpFor(0.3).rise;
  const full = bumpFor(0.5).rise;
  assert.ok(short < middle && middle < full);
  near(bumpFor(2).rise, full, 1e-9);
});

test('a passing overlap of the two controls is not a bump', () => {
  assert.equal(bumpFor(2 * DT).world.bumps, 0);
});

test('a blob in the air is not thrown again', () => {
  const world = worldAt(4);
  run(world, 'both', 0.5);
  run(world, 'none', 0.2);
  assert.ok(!grounded(world.blobs[0]));
  run(world, 'both', 0.2);
  const rising = velocity(world.blobs[0]).y;
  step(world, { left: false, right: false });
  assert.equal(world.bumps, 1);
  assert.ok(velocity(world.blobs[0]).y < rising + 0.1);
  assert.deepEqual(world.events.map((e) => e.type), ['jolt']);
});

test('from the foot of the ledge a bump and a tilt carry it over', () => {
  const world = worldAt(29.3);
  run(world, 'both', 0.5);
  run(world, 'right', 1.5);
  assert.ok(centre(world.blobs[0]).x > 31);
  assert.ok(centre(world.blobs[0]).y > 3.2);
});

test('a bigger blob still rolls with the tilt and is still thrown by a bump', () => {
  const world = worldAt(4, 4);
  run(world, 'right', 1);
  assert.ok(velocity(world.blobs[0]).x > 0.8);
  run(world, 'none', 6);
  run(world, 'both', 0.5);
  run(world, 'none', DT);
  near(velocity(world.blobs[0]).y, RULES.bumpSpeed, 0.6);
  assert.equal(world.bumps, 1);
});

test('one bump throws every blob that is on the ground', () => {
  const world = worldWith(BARE, [[3, 1], [5, 1], [7, 1, 6]]);
  world.blobs[2].vy.fill(0);
  world.blobs[2].airborne = 1;
  run(world, 'both', 0.5);
  world.blobs[2].airborne = 1;
  step(world, { left: false, right: false });
  assert.equal(world.events.filter((e) => e.type === 'throw').length, 2);
  assert.equal(world.bumps, 1);
});

test('a blob within 1 m of the flag goes home and the level is finished', () => {
  const world = worldAt(45.2, 3);
  assert.ok(!world.finished);
  assert.ok(distanceToFlag(world, world.blobs[0]) > 1);
  const seen = [];
  run(world, 'right', 2, (w) => seen.push(...w.events.map((e) => e.type).filter((t) => t === 'home' || t === 'finish')));
  assert.deepEqual(seen, ['home', 'finish']);
  assert.ok(world.finished);
  assert.equal(world.arrived, 3);
  assert.equal(world.blobs.length, 0);
  const time = timeOf(world);
  run(world, 'none', 1);
  assert.equal(timeOf(world), time);
});

test('the level is finished only when the last blob has left it', () => {
  const world = worldWith(BARE, [[46.6, 1], [3, 2]]);
  assert.equal(world.arrived, 1);
  assert.equal(world.blobs.length, 1);
  assert.ok(!world.finished);
});

test('flying high over the flag does not count', () => {
  const world = worldAt(3);
  const [blob] = world.blobs;
  blob.x.forEach((x, i) => {
    blob.x[i] = x + 44;
    blob.y[i] += 4;
  });
  assert.ok(distanceToFlag(world, blob) > RULES.flagReach);
});
