// The drawing of each kind of plant, in metres with y up. Soft colours and no
// ink line, so that nothing growing looks like something to touch or to avoid.
import { ellipse, polygon, stroke } from '../draw/paint.js';

// The stem rises from the root and bends the further, the higher it goes.
function stem(ctx, x, y, height, angle, up, color, width) {
  const tip = { x: x + Math.sin(angle) * height, y: y + up * Math.cos(angle) * height };
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + Math.sin(angle) * height * 0.15, y + up * height * 0.6, tip.x, tip.y);
  stroke(ctx, color, width * 1.6);
  return tip;
}

const HEAD = 1.4;

function petals(ctx, { x, y }, count, reach, size, color, turn) {
  for (let i = 0; i < count; i++) {
    const a = turn + (i / count) * Math.PI * 2;
    ellipse(ctx, x + Math.cos(a) * reach * HEAD, y + Math.sin(a) * reach * HEAD, size * HEAD, size * HEAD * 0.55, color, a);
  }
}

const DRAW = {
  grass(ctx, p, [light, , blade]) {
    for (const [spread, long] of [[-0.45, 0.8], [0.05, 1], [0.5, 0.7]]) {
      stem(ctx, p.x, p.y - 0.03, p.height * long, p.angle + spread, 1, spread === 0.05 ? light : blade, 0.035);
    }
  },
  daisy(ctx, p, [, , blade]) {
    const tip = stem(ctx, p.x, p.y, p.height, p.angle, 1, blade, 0.028);
    petals(ctx, tip, 7, 0.065, 0.05, p.hue < 0.5 ? '#fffaf0' : '#fde9ae', -p.angle);
    ellipse(ctx, tip.x, tip.y, 0.047, 0.047, '#e9a92f');
  },
  bluebell(ctx, p, [, , blade]) {
    const tip = stem(ctx, p.x, p.y, p.height, p.angle + 0.25, 1, blade, 0.028);
    for (const [dx, dy] of [[0.04, -0.02], [-0.02, -0.11]]) {
      const [x, y] = [tip.x + dx, tip.y + dy];
      const bell = [[-0.055, -0.075], [-0.035, 0.01], [0, 0.035], [0.035, 0.01], [0.055, -0.075], [0, -0.045]];
      polygon(ctx, bell.map(([u, v]) => [x + u * HEAD, y + v * HEAD]), p.hue < 0.6 ? '#9db4f2' : '#c7b1ee');
    }
  },
  fern(ctx, p) {
    for (const spread of [-0.55, 0.1, 0.6]) {
      const long = p.height * (spread === 0.1 ? 1.25 : 0.9);
      const tip = stem(ctx, p.x, p.y, long, p.angle + spread, 1, '#8a5a2c', 0.022);
      for (let t = 0.3; t < 1; t += 0.22) {
        const [x, y] = [p.x + (tip.x - p.x) * t * t, p.y + (tip.y - p.y) * t];
        for (const side of [-1, 1]) ellipse(ctx, x + side * 0.055 * (1.1 - t), y, 0.07 * (1.15 - t), 0.022, p.hue < 0.5 ? '#c9772f' : '#b4532e', side * 0.5 - p.angle);
      }
    }
  },
  aster(ctx, p) {
    const tip = stem(ctx, p.x, p.y, p.height, p.angle, 1, '#7a5a34', 0.026);
    petals(ctx, tip, 9, 0.07, 0.045, p.hue < 0.5 ? '#a77bd0' : '#8f8ee0', -p.angle);
    ellipse(ctx, tip.x, tip.y, 0.042, 0.042, '#f6d36a');
  },
  seedhead(ctx, p) {
    const tip = stem(ctx, p.x, p.y, p.height * 1.25, p.angle - 0.15, 1, '#c49a4e', 0.022);
    for (let i = 0; i < 4; i++) {
      for (const side of [-1, 1]) {
        ellipse(ctx, tip.x - Math.sin(p.angle) * i * 0.045 + side * 0.028, tip.y - Math.cos(p.angle) * i * 0.055, 0.022, 0.045, '#e8bf69', side * 0.5 - p.angle);
      }
    }
  },
  lampbloom(ctx, p, [, shade]) {
    const tip = stem(ctx, p.x, p.y, p.height, p.angle, 1, shade, 0.03);
    const [core, halo] = p.hue < 0.5 ? ['#b8fff0', '120,255,230'] : ['#e8d6ff', '200,160,255'];
    ellipse(ctx, tip.x, tip.y, 0.25, 0.25, `rgba(${halo},0.13)`);
    ellipse(ctx, tip.x, tip.y, 0.14, 0.14, `rgba(${halo},0.26)`);
    ellipse(ctx, tip.x, tip.y, 0.072, 0.09, core, -p.angle);
  },
  cattail(ctx, p, [, , blade]) {
    stem(ctx, p.x + 0.05, p.y, p.height * 0.8, p.angle + 0.4, 1, blade, 0.025);
    const tip = stem(ctx, p.x, p.y, p.height * 1.4, p.angle, 1, blade, 0.025);
    ellipse(ctx, tip.x - Math.sin(p.angle) * 0.09, tip.y - Math.cos(p.angle) * 0.09, 0.055, 0.14, '#8d6f86', -p.angle);
  },
  frond(ctx, p, [light]) {
    for (const spread of [-0.7, -0.2, 0.35, 0.8]) {
      const tip = stem(ctx, p.x, p.y, p.height * 0.75, p.angle + spread, 1, '#3f8f8c', 0.03);
      ellipse(ctx, tip.x, tip.y, 0.028, 0.028, light);
    }
  },
  // Hangs from its root straight along the pull.
  vine(ctx, p, [light, , blade]) {
    const tip = stem(ctx, p.x, p.y, p.height, p.angle, -1, blade, 0.028);
    for (let t = 0.35; t <= 1; t += 0.32) {
      ellipse(ctx, p.x + (tip.x - p.x) * t * t + (t > 0.6 ? -0.04 : 0.04), p.y + (tip.y - p.y) * t, 0.055, 0.032, light, 0.7 - p.angle);
    }
  },
};

// Draws the plants between `from` and `to`.
export function drawPlants(ctx, plants, grass, from = -Infinity, to = Infinity) {
  for (const p of plants) if (p.x > from && p.x < to) DRAW[p.kind](ctx, p, grass);
}
