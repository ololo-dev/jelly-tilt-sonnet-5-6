// The plants and creatures of each region, alive on the map: a few beside every
// level, drawn on a canvas of their own over the painted country.
import { drawCreature } from '../living/fauna.js';
import { drawPlants } from '../living/flora.js';
import { KINDS } from '../living/habits.js';
import { themeOf } from '../living/regions.js';

const SCALE = 62; // map pixels to the metre the drawings are made in

// Where everything stands, beside the places of the plan.
export function inhabit(levels, places, closed, width) {
  const within = (x) => Math.max(30, Math.min(width - 30, x));
  return places.flatMap((place, i) => {
    const theme = themeOf(levels[i]);
    const side = place.mark.x > place.x ? -1 : 1;
    const kinds = theme.plants.map(([kind]) => kind);
    const plants = [[side * 82, 34], [-side * 84, 30], [side * 68, 46]].map(([dx, dy], k) => ({
      x: place.x + dx, y: place.y + dy, theme, faded: closed[i], plant: { kind: kinds[(i + k) % kinds.length], x: 0, y: 0, height: 0.42, hue: ((i + k) % 3) / 3, angle: 0 },
    }));
    const kind = theme.creatures[i % theme.creatures.length];
    return [...plants, { x: within(place.x + side * 88), y: place.y + 8, theme, faded: closed[i], kind, order: i }];
  });
}

// A creature pottering about its spot.
function potter({ kind, order }, time) {
  const age = time + order * 1.9;
  const walks = KINDS[kind].habit === 'busy';
  return { kind, x: walks ? Math.sin(age * 0.5) * 0.25 : 0, y: 0, lift: KINDS[kind].flies ? 0.4 + Math.sin(age * 2) * 0.08 : 0, face: walks && Math.cos(age * 0.5) < 0 ? -1 : 1, hide: 0, crouch: 0, alarm: 0, vx: walks ? 0.3 : 0, age, look: { x: Math.sin(age * 0.7), y: 0 } };
}

function drawOne(ctx, item, time) {
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.scale(SCALE, -SCALE);
  ctx.globalAlpha = item.faded ? 0.6 : 1;
  if (item.plant) {
    item.plant.angle = time && Math.sin(time * 1.6 + item.x) * 0.16;
    drawPlants(ctx, [item.plant], item.theme.grass);
  } else {
    drawCreature(ctx, potter(item, time), KINDS[item.kind].flies);
  }
  ctx.restore();
}

// Redraws what is within `window` {left, top, width, height} of the map.
export function drawLife(ctx, ratio, items, time, window) {
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(window.left, window.top, window.width, window.height);
  for (const item of items) {
    const seen = item.x > window.left - 40 && item.x < window.left + window.width + 40 && item.y > window.top - 40 && item.y < window.top + window.height + 60;
    if (seen) drawOne(ctx, item, time);
  }
}
