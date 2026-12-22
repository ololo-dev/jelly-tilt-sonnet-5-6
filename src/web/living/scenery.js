// All that lives in one level. It watches the world and never touches it.
import { KINDS, behave, settle } from './habits.js';
import { drawCreature } from './fauna.js';
import { drawPlants } from './flora.js';
import { grow, sway } from './plants.js';
import { themeOf } from './regions.js';

export function createScenery(level, geometry) {
  const theme = themeOf(level);
  const plants = grow(level, geometry);
  const creatures = settle(level.creatures ?? [], geometry);
  return {
    plants,
    creatures,
    // `seen`: {blobs: [{x, y, r, vx}], tilt, jolt, time, dt}
    update(seen) {
      sway(plants, seen);
      behave(creatures, geometry, seen);
    },
    // Draws what stands between `from` and `to`.
    draw(ctx, from, to) {
      drawPlants(ctx, plants, theme.grass, from, to);
      for (const c of creatures) if (c.x > from - 1 && c.x < to + 1) drawCreature(ctx, c, KINDS[c.kind].flies);
    },
  };
}
