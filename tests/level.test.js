import assert from 'node:assert/strict';
import test from 'node:test';
import { buildGeometry, cutPits, heightAt, isSolid, nearestSurface } from '../src/core/level.js';
import { cos, sin } from '../src/core/math.js';
import { inPolygon, nearestEdge, signedArea } from '../src/core/polygon.js';
import { HOLLOW, LEVELS, MEADOW } from './helpers.js';

const geometry = buildGeometry(MEADOW);
const hollow = buildGeometry(HOLLOW);

test('level 1 is the ground of the brief, with its five berries', () => {
  assert.equal(MEADOW.ground.length, 12);
  assert.deepEqual([MEADOW.start, MEADOW.flag], [3, 47]);
  assert.deepEqual(MEADOW.ground.slice(6, 8), [[30, 2], [30, 3.2]]);
  assert.deepEqual(MEADOW.berries, [11, 17, 23, 34, 41]);
});

test('every level file holds its ground, start, flag, berries and walkthrough', () => {
  assert.deepEqual(LEVELS.map((level) => level.id), LEVELS.map((_, i) => i + 1));
  assert.equal(LEVELS.length, 12);
  for (const level of LEVELS) {
    for (const key of ['name', 'ground', 'start', 'flag', 'berries', 'walkthrough']) assert.ok(level[key] !== undefined, key);
  }
});

test('the ground is straight between its points and steps up at the ledge', () => {
  assert.equal(heightAt(geometry, 4), 2);
  assert.equal(heightAt(geometry, 11), 1.25);
  assert.equal(heightAt(geometry, 29.99), 2);
  assert.equal(heightAt(geometry, 30), 3.2);
});

test('everything under the line, and beyond the end walls, is solid', () => {
  assert.ok(isSolid(geometry, 4, 1.9));
  assert.ok(!isSolid(geometry, 4, 2.1));
  assert.ok(isSolid(geometry, -0.1, 5));
  assert.ok(isSolid(geometry, 50.1, 5));
});

test('the nearest surface gives the way out of the ground', () => {
  const floor = nearestSurface(geometry, 4, 1.9);
  assert.deepEqual([floor.x, floor.y, floor.nx + 0, floor.ny], [4, 2, 0, 1]);
  assert.ok(Math.abs(floor.d - 0.1) < 1e-9);
  const ledge = nearestSurface(geometry, 30.05, 2.5);
  assert.deepEqual([ledge.x, ledge.nx, ledge.ny + 0], [30, -1, 0]);
});

test('only outward corners are listed, the top of the ledge among them', () => {
  assert.ok(geometry.corners.some((c) => c.x === 30 && c.y === 3.2));
  assert.ok(!geometry.corners.some((c) => c.x === 30 && c.y === 2));
});

test('a pit is cut deep into the ground line', () => {
  const [[from, to]] = HOLLOW.pits;
  const middle = (from + to) / 2;
  assert.ok(heightAt(hollow, middle) < hollow.lowest - 10);
  assert.ok(!isSolid(hollow, middle, 0));
  assert.ok(isSolid(hollow, from - 0.1, 0));
  assert.deepEqual(cutPits([[0, 1], [10, 1]]), [[0, 1], [10, 1]]);
});

test('rock is solid inside and pushes outwards on every face', () => {
  // The squeeze of level 2: a passage 1.3 m high under a block of rock.
  const under = 4.3 - heightAt(hollow, 22.5);
  assert.ok(Math.abs(under - 1.3) < 1e-9);
  assert.ok(isSolid(hollow, 22.5, 5));
  assert.ok(!isSolid(hollow, 22.5, 3.5));
  const below = nearestSurface(hollow, 22.5, 4.4);
  assert.deepEqual([below.nx + 0, below.ny], [0, -1]);
  const side = nearestSurface(hollow, 21.1, 7);
  assert.deepEqual([side.nx, side.ny + 0], [-1, 0]);
});

test('a block wound either way is the same solid', () => {
  const square = [[2, 5], [3, 5], [3, 6], [2, 6]];
  for (const points of [square, square.toReversed()]) {
    const g = buildGeometry({ ground: [[0, 1], [10, 1]], blocks: [points] });
    assert.equal(nearestSurface(g, 2.5, 5.9).ny, 1);
    assert.equal(g.corners.length, 4);
  }
});

test('a shut gate blocks the way and an opened one is gone', () => {
  const [gate] = HOLLOW.gates;
  assert.ok(isSolid(hollow, gate.x + 0.3, 5));
  assert.ok(!isSolid(buildGeometry(HOLLOW, new Set([0])), gate.x + 0.3, 5));
});

test('polygons know their insides, edges and winding', () => {
  const [xs, ys] = [[0, 1, 1, 0], [0, 0, 1, 1]];
  assert.ok(inPolygon(xs, ys, 0.5, 0.5));
  assert.ok(!inPolygon(xs, ys, 1.5, 0.5));
  assert.equal(signedArea(xs, ys), 1);
  const edge = nearestEdge(xs, ys, 0.5, -0.2);
  assert.deepEqual([edge.i, edge.j, edge.t, edge.d], [0, 1, 0.5, 0.2]);
});

test('own sin and cos agree with Math within the range of tilt', () => {
  for (let a = -0.53; a <= 0.53; a += 0.01) {
    assert.ok(Math.abs(sin(a) - Math.sin(a)) < 1e-9);
    assert.ok(Math.abs(cos(a) - Math.cos(a)) < 1e-9);
  }
});
