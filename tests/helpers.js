import { readFile } from 'node:fs/promises';
import { buildGeometry } from '../src/core/level.js';
import { loadLevels } from '../src/core/levels.js';
import { HOLDS } from '../src/core/replay.js';
import { centre, createBlob, radiusOf } from '../src/core/softbody.js';
import { DT, createWorld, step } from '../src/core/world.js';

export const read = async (name) => JSON.parse(await readFile(new URL(`../levels/${name}`, import.meta.url), 'utf8'));
export const LEVELS = await loadLevels(read);
export const [MEADOW, HOLLOW] = LEVELS;

// A record with every level finished, so that a test may open any of them.
export const OPEN = Object.fromEntries(LEVELS.map((level) => [level.id, { best: 999, stars: {} }]));

// Level 1 as it was before there was anything to eat: for the rules of rolling.
export const BARE = { ...MEADOW, berries: [] };

// Holds the named controls (and `extra` ones) for some seconds; `watch` sees the
// world after each step.
export function run(world, hold, seconds, watch, extra) {
  for (let i = Math.round(seconds / DT); i > 0; i--) {
    step(world, { ...HOLDS[hold], ...extra });
    watch?.(world);
  }
  return world;
}

// A blob of `size` standing at x on a level's ground, or at height y.
export function blobAt(world, x, size = 1, y = undefined) {
  const floor = world.geometry.segments.find((s) => s.dx > 0 && x >= s.ax && x < s.ax + s.dx);
  const height = y ?? floor.ay + (floor.dy * (x - floor.ax)) / floor.dx + radiusOf(size);
  return Object.assign(createBlob(x, height, size), { id: world.nextId++ });
}

// A world with these blobs ([x, size, y]) put down and left to settle.
export function worldWith(level, blobs, { opened = [] } = {}) {
  const world = createWorld(level);
  opened.forEach((gate) => world.opened.add(gate));
  world.geometry = buildGeometry(level, world.opened);
  world.blobs = blobs.map(([x, size, y]) => blobAt(world, x, size, y));
  return run(world, 'none', 1);
}

export const worldAt = (x, size = 1, y = undefined) => worldWith(BARE, [[x, size, y]]);

export const span = (values) => Math.max(...values) - Math.min(...values);
export const middle = (world) => centre(world.blobs[0]);
export const sizes = (world) => world.blobs.map((blob) => blob.size).sort((a, b) => a - b);
