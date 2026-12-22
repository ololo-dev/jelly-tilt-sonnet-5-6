import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createClock } from '../src/core/clock.js';
import { HOLDS, createReplay, play } from '../src/core/replay.js';
import { createSession } from '../src/core/session.js';
import { createBlob } from '../src/core/softbody.js';
import { DT } from '../src/core/world.js';
import { HOLLOW, LEVELS, MEADOW, OPEN } from './helpers.js';

const IDLE = { left: false, right: false, split: false, gather: false };

test('a replay holds each move from its step on; split is a single press', () => {
  const at = createReplay([[1, 'right'], [2, 'split'], [3, 'gather'], [4, 'release'], [4, 'both']]);
  assert.deepEqual([0, 1, 2, 3, 4].map(at), [
    IDLE,
    { ...IDLE, ...HOLDS.right },
    { ...IDLE, ...HOLDS.right, split: true },
    { ...IDLE, ...HOLDS.right, gather: true },
    { ...IDLE, ...HOLDS.both },
  ]);
});

test('the walkthrough of level 1 brings a grown jelly home', () => {
  const { time, ...result } = play(MEADOW);
  assert.deepEqual(result, { level: 1, name: 'Meadow Run', finished: true, bumps: 1, berries: 5, of: 5, arrived: 6, things: [], stars: 3 });
  assert.ok(time > 10 && time < 40);
});

test('the walkthrough of level 2 eats, splits, gathers and bumps its way home', () => {
  const { time, ...result } = play(HOLLOW);
  assert.deepEqual(result, { level: 2, name: 'Lantern Hollow', finished: true, bumps: 2, berries: 6, of: 6, arrived: 7, things: [], stars: 3 });
  assert.ok(time > 10 && time < 40);
  const moves = new Set(HOLLOW.walkthrough.map(([, move]) => move));
  for (const move of ['right', 'both', 'split', 'gather', 'release']) assert.ok(moves.has(move), move);
});

test('a walkthrough that goes nowhere reports unfinished', () => {
  assert.equal(play({ ...MEADOW, walkthrough: [] }, 60).finished, false);
});

test('play.js prints one line of JSON a level, the same each time', () => {
  const script = fileURLToPath(new URL('../play.js', import.meta.url));
  const once = execFileSync(process.execPath, [script], { encoding: 'utf8' });
  assert.equal(execFileSync(process.execPath, [script], { encoding: 'utf8' }), once);
  const lines = once.trim().split('\n').map(JSON.parse);
  assert.deepEqual(lines.map((line) => line.level), LEVELS.map((level) => level.id));
  assert.ok(lines.every((line) => line.finished));
  for (const line of lines) assert.deepEqual(Object.keys(line), ['level', 'name', 'finished', 'time', 'bumps', 'berries', 'of', 'arrived', 'things', 'stars']);
});

// A session standing in level i, with every level open to it.
function sessionAt(i) {
  const session = createSession(LEVELS, { ...OPEN });
  session.start(i);
  return session;
}

test('demo mode plays whichever level is open, as play.js does', () => {
  for (const [i, level] of LEVELS.entries()) {
    const session = sessionAt(i);
    session.toggleDemo();
    assert.ok(session.demo);
    while (!session.world.finished) session.advance(IDLE);
    assert.equal(Math.round(session.world.finishTime * 1000) / 1000, play(level).time);
  }
});

test('the next level follows, demo mode carrying on, and after the last there is none', () => {
  const session = sessionAt(0);
  assert.ok(session.hasNext);
  session.next();
  assert.deepEqual([session.world.level.id, session.demo], [2, false]);
  session.toggleDemo();
  session.next();
  assert.deepEqual([session.world.level.id, session.demo], [3, true]);
  const last = sessionAt(11);
  assert.deepEqual([last.hasNext, last.next(), last.world.level.id], [false, false, 12]);
});

test('the player takes the world back, or starts again', () => {
  const session = createSession(LEVELS);
  session.toggleDemo();
  for (let i = 0; i < 100; i++) session.advance(IDLE);
  session.takeOver();
  assert.ok(!session.demo);
  assert.deepEqual(session.advance(HOLDS.right), HOLDS.right);
  assert.ok(session.world.steps > 100);
  session.restart();
  assert.equal(session.world.steps, 0);
  session.toggleDemo();
  session.toggleDemo();
  assert.ok(!session.demo);
});

test('if a demonstrated level starts over, so does its walkthrough', () => {
  const session = sessionAt(1);
  session.toggleDemo();
  for (let i = 0; i < 300; i++) session.advance(IDLE);
  session.world.blobs = [Object.assign(createBlob(43, -20), { id: 9 })];
  session.advance(IDLE);
  assert.equal(session.world.steps, 0);
  while (!session.world.finished) session.advance(IDLE);
  assert.equal(session.world.arrived, 7);
});

test('however slowly pictures come, a second holds 120 steps', () => {
  for (const fps of [144, 60, 24, 5]) {
    const clock = createClock(DT);
    let steps = 0;
    for (let frame = 0; frame <= fps * 2; frame++) steps += clock.steps(frame / fps);
    assert.ok(Math.abs(steps - 240) <= 1, `${fps} fps gave ${steps}`);
  }
});

test('a long pause is not caught up all at once', () => {
  const clock = createClock(DT);
  clock.steps(0);
  assert.equal(clock.steps(60), 60);
});
