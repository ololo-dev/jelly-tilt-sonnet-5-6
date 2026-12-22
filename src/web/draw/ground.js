// The level itself: soil and stone under a lip of turf and an inked line, in
// the colours of its region.
import { INK, ellipse, polygon, scatter, stroke, wobbly } from './paint.js';

const FAR = 40; // metres of solid drawn beyond the level's edges

function outline(points) {
  const [first] = points;
  const last = points.at(-1);
  return [[first[0] - FAR, first[1]], ...points, [last[0] + FAR, last[1]], [last[0] + FAR, -FAR], [first[0] - FAR, -FAR]];
}

const faces = (points) => points.slice(1).map((b, i) => [points[i], b]);

function soil(ctx, points, theme) {
  const fill = ctx.createLinearGradient(0, 3.5, 0, -5);
  [0, 0.45, 1].forEach((at, i) => fill.addColorStop(at, theme.soil[i]));
  polygon(ctx, outline(points), fill);
}

function stone(ctx, x, y, r, tilt, [dull, light]) {
  ellipse(ctx, x, y, r * 1.35, r, dull, tilt);
  stroke(ctx, '#3d2a33', 0.04);
  ellipse(ctx, x - r * 0.25, y + r * 0.3, r * 0.7, r * 0.35, light, tilt);
}

// A pale shard caught in the night's slate.
function crystal(ctx, x, y, r, tilt, color) {
  const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
  polygon(ctx, [[-0.4, 0], [0, 1.6], [0.4, 0], [0, -0.3]].map(([u, v]) => [x + (u * c - v * s) * r, y + (u * s + v * c) * r]), color);
}

function root(ctx, x, y, dx, dy) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.bezierCurveTo(x + 0.2, y - 0.3, x - 0.1 + dx, y - 0.5, x + dy - 0.5, y - 0.7 - dx);
  stroke(ctx, '#3d2a33', 0.04);
}

// Pebbles, flecks and roots buried in the soil: where each lies and how to
// draw it, settled once.
function buried(points, theme) {
  const random = scatter(23);
  const [minX] = points[0];
  const [maxX] = points.at(-1);
  const bits = [];
  const lay = (count, make) => {
    for (let i = 0; i < count; i++) {
      const x = minX - 8 + random() * (maxX - minX + 16);
      const y = -6 + random() * 13;
      bits.push({ x, y, draw: make(x, y, i) });
    }
  };
  lay(700, (x, y) => {
    const [rx, color, angle] = [0.035 + random() * 0.04, random() < 0.5 ? theme.pebble[0] : theme.soil[2], random() * 3];
    return (ctx) => ellipse(ctx, x, y, rx, 0.025, color, angle);
  });
  lay(90, (x, y) => {
    const [r, tilt] = [0.09 + random() * random() * 0.3, random() - 0.5];
    return (ctx) => stone(ctx, x, y, r, tilt, theme.pebble);
  });
  lay(40, (x, y, i) => {
    const [a, b] = [random(), random()];
    if (theme.backdrop !== 'crags') return (ctx) => root(ctx, x, y, a * 0.4, b);
    return (ctx) => crystal(ctx, x, y, 0.1 + a * 0.12, b - 0.5, theme.litter.colors[i % 2]);
  });
  return bits;
}

// Dry-stone courses facing every upright drop: the end cliffs and the ledge.
function cliffs(ctx, points, floor) {
  const random = scatter(57);
  for (const [[ax, ay], [bx, by]] of faces(points)) {
    if (ax !== bx) continue;
    const inward = ay > by ? -1 : 1; // which way the solid lies from the face
    const foot = Math.max(Math.min(ay, by), floor - 6) - 0.45;
    const top = Math.max(ay, by);
    for (let y = foot; y < top - 0.05; y += 0.3) {
      const h = Math.min(0.3, top - y);
      for (let depth = 0; depth < 0.7;) {
        const w = 0.28 + random() * 0.3;
        ctx.beginPath();
        ctx.roundRect(Math.min(ax + inward * depth, ax + inward * (depth + w)), y, w, h, 0.07);
        ctx.fillStyle = ['#a79a94', '#94868a', '#b7a89a'][Math.floor(random() * 3)];
        ctx.fill();
        stroke(ctx, '#4a3a45', 0.035);
        depth += w;
      }
    }
  }
}

// Stretches of the line between upright faces: what grass grows on.
function meadows(points) {
  const runs = [[points[0]]];
  for (const [a, b] of faces(points)) {
    if (a[0] === b[0]) runs.push([b]);
    else runs.at(-1).push(b);
  }
  return runs.filter((run) => run.length > 1);
}

const along = (run, x) => {
  const i = Math.max(1, run.findIndex((p) => p[0] >= x));
  const [[ax, ay], [bx, by]] = [run[i - 1], run[i]];
  return ay + ((by - ay) * (x - ax)) / (bx - ax);
};

// A lip of turf with a scalloped lower edge.
function turf(run, random) {
  const lip = new Path2D();
  const left = run[0][0];
  const right = run.at(-1)[0];
  for (const [x, y] of run) lip.lineTo(x, y);
  let x = right;
  lip.lineTo(x, along(run, x) - 0.2);
  while (x > left) {
    const next = Math.max(left, x - 0.3 - random() * 0.35);
    const middle = (x + next) / 2;
    lip.quadraticCurveTo(middle, along(run, middle) - 0.32 - random() * 0.16, next, along(run, next) - 0.19);
    x = next;
  }
  lip.closePath();
  return lip;
}

// What lies in the turf of each region: clover, fallen leaves, or glints.
const LITTER = {
  clover(x, y, random, [leaf, bloom]) {
    const colors = [0, 1, 2].map(() => (random() < 0.1 ? bloom : leaf));
    return (ctx) => colors.forEach((color, i) => ellipse(ctx, x + Math.cos(i * 2.1) * 0.045, y + Math.sin(i * 2.1) * 0.03, 0.045, 0.03, color));
  },
  leaves(x, y, random, colors) {
    const [color, angle] = [colors[Math.floor(random() * colors.length)], random() * 1.4 - 0.7];
    return (ctx) => ellipse(ctx, x, y + 0.02, 0.085, 0.035, color, angle);
  },
  sparks(x, y, random, colors) {
    const [color, depth] = [colors[Math.floor(random() * colors.length)], 0.08 + random() * 0.12];
    return (ctx) => ellipse(ctx, x, y - depth, 0.022, 0.022, color);
  },
};

// The lips of turf and what is scattered over them, settled once.
function meadow(points, { litter }) {
  const random = scatter(41);
  const lips = [];
  const bits = [];
  for (const run of meadows(points)) {
    lips.push(turf(run, random));
    for (let x = run[0][0] + 0.2 + random(); x < run.at(-1)[0] - 0.2; x += 0.25 + random() * 0.6) {
      const y = along(run, x);
      bits.push({ x, y, draw: LITTER[litter.kind](x, y, random, litter.colors) });
    }
  }
  return { lips, bits };
}

function grass(ctx, lips, [light, shade]) {
  for (const lip of lips) {
    ctx.save();
    ctx.translate(0, -0.08);
    ctx.fillStyle = shade;
    ctx.fill(lip);
    ctx.restore();
    ctx.fillStyle = light;
    ctx.fill(lip);
  }
}

// Only what is within `reach` of (x, y) is worth drawing.
function drawBits(ctx, bits, { x, y, reach }) {
  for (const bit of bits) if (Math.abs(bit.x - x) < reach + 1 && Math.abs(bit.y - y) < reach + 1) bit.draw(ctx);
}

function inkLine(points) {
  const path = new Path2D();
  const random = scatter(7);
  for (const [a, b] of faces(points)) wobbly(path, a, b, random);
  return path;
}

// Darkness filling each pit, so it reads as a drop out of the level.
function chasms(ctx, pits, lip) {
  for (const [from, to] of pits) {
    const dark = ctx.createLinearGradient(0, lip, 0, lip - 3);
    dark.addColorStop(0, 'rgba(24,14,36,0.35)');
    dark.addColorStop(1, 'rgba(24,14,36,1)');
    ctx.fillStyle = dark;
    ctx.fillRect(from, lip - 40, to - from, 40);
  }
}

// `line` is the ground line with the pits cut into it. Returns a function that
// draws what of it can be seen: within `see.reach` of (see.x, see.y).
export function createGround(level, { line, lowest }, theme) {
  const edge = inkLine(line);
  const below = buried(line, theme);
  const { lips, bits } = meadow(line, theme);
  return (ctx, see) => {
    ctx.save();
    soil(ctx, line, theme);
    ctx.clip();
    drawBits(ctx, below, see);
    cliffs(ctx, line, lowest);
    ctx.restore();
    chasms(ctx, level.pits ?? [], lowest + 1.2);
    grass(ctx, lips, theme.grass);
    drawBits(ctx, bits, see);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.07;
    ctx.lineCap = 'round';
    ctx.stroke(edge);
  };
}
