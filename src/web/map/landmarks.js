// What stands beside each level on the map: a little picture of its idea, about
// 80 px wide, drawn around (0, 0) with its foot near y = 24. y runs down.
import { INK, ellipse, polygon, stroke } from '../draw/paint.js';

const CREAM = '#fff4dc';

function line(ctx, points, color, width) {
  ctx.beginPath();
  points.forEach(([x, y]) => ctx.lineTo(x, y));
  stroke(ctx, color, width);
}

function shape(ctx, points, fill, edge = 2) {
  polygon(ctx, points, fill);
  stroke(ctx, INK, edge);
}

function blob(ctx, x, y, rx, ry, fill, edge = 2) {
  ellipse(ctx, x, y, rx, ry, fill);
  if (edge) stroke(ctx, INK, edge);
}

function sails(ctx, x, y, r, color) {
  for (let i = 0; i < 4; i++) {
    const a = 0.5 + (i * Math.PI) / 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    shape(ctx, [[x, y], [x + c * r, y + s * r], [x + c * r * 0.9 - s * r * 0.3, y + s * r * 0.9 + c * r * 0.3]], color, 1.5);
  }
  blob(ctx, x, y, 3, 3, '#ffc53d', 1.5);
}

function toadstool(ctx, x, foot, size) {
  shape(ctx, [[x - size * 0.2, foot], [x - size * 0.14, foot - size * 0.6], [x + size * 0.14, foot - size * 0.6], [x + size * 0.2, foot]], CREAM);
  ctx.beginPath();
  ctx.ellipse(x, foot - size * 0.55, size * 0.6, size * 0.5, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = '#ffa624';
  ctx.fill();
  stroke(ctx, INK, 2);
  ellipse(ctx, x - size * 0.2, foot - size * 0.8, size * 0.1, size * 0.07, CREAM);
  ellipse(ctx, x + size * 0.22, foot - size * 0.72, size * 0.08, size * 0.06, CREAM);
}

function briar(ctx, x, y, r) {
  for (let i = 0; i < 7; i++) {
    const a = Math.PI + (i / 6) * Math.PI;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    shape(ctx, [[x - s * 4, y + c * 4], [x + c * r * 1.7, y + s * r * 1.7], [x + s * 4, y - c * 4]], CREAM, 1.5);
  }
  blob(ctx, x, y, r, r * 0.75, '#8a2450');
}

function lantern(ctx, x, foot, high) {
  line(ctx, [[x, foot], [x, foot - high]], INK, 3);
  ellipse(ctx, x, foot - high - 8, 17, 17, 'rgba(255,205,110,0.4)');
  blob(ctx, x, foot - high - 8, 7, 9, '#ffcf6a');
  line(ctx, [[x - 6, foot - high - 17], [x + 6, foot - high - 17]], INK, 3);
}

const DRAW = {
  mill(ctx) {
    shape(ctx, [[-14, 24], [-8, -14], [8, -14], [14, 24]], '#efe4d8');
    shape(ctx, [[-11, -13], [0, -27], [11, -13]], '#b9697c');
    shape(ctx, [[-4, 24], [-4, 12], [4, 12], [4, 24]], '#7a534a', 1.5);
    sails(ctx, 0, -13, 24, CREAM);
  },
  lanterns(ctx) {
    lantern(ctx, -24, 24, 26);
    lantern(ctx, 2, 24, 40);
    lantern(ctx, 26, 24, 18);
  },
  toadstools(ctx) {
    toadstool(ctx, -22, 24, 24);
    toadstool(ctx, 6, 22, 40);
    toadstool(ctx, 30, 26, 18);
  },
  pinwheels(ctx) {
    for (const [x, high, r] of [[-20, 40, 15], [16, 28, 18]]) {
      line(ctx, [[x, 24], [x, 24 - high]], INK, 3);
      sails(ctx, x, 24 - high, r, '#7fc4d6');
    }
    for (const y of [-30, -20]) line(ctx, [[20, y], [34, y - 3], [40, y - 9], [36, y - 13]], CREAM, 3);
  },
  brambles(ctx) {
    briar(ctx, -22, 18, 12);
    briar(ctx, 20, 20, 11);
    briar(ctx, 0, 12, 16);
  },
  falls(ctx) {
    shape(ctx, [[-36, 24], [-32, -22], [-10, -26], [-8, 24]], '#8d7f8e');
    shape(ctx, [[36, 24], [32, -16], [12, -20], [10, 24]], '#8d7f8e');
    polygon(ctx, [[-9, -23], [11, -19], [13, 24], [-10, 24]], '#8fd0e0');
    for (const x of [-4, 3, 8]) line(ctx, [[x, -18], [x + 1, 20]], CREAM, 2);
    shape(ctx, [[-20, 2], [22, 2], [20, 9], [-18, 9]], '#d79a58');
    for (const x of [-6, 6]) blob(ctx, x, 24, 9, 5, CREAM, 0);
  },
  chimney(ctx) {
    shape(ctx, [[-16, 24], [-13, -20], [9, -20], [12, 24]], '#b96a54');
    for (let y = -10; y < 24; y += 10) line(ctx, [[-14, y], [11, y]], '#8a4a3e', 1.5);
    shape(ctx, [[-17, -20], [13, -20], [13, -27], [-17, -27]], '#8d7f8e');
    for (const [x, y, r] of [[0, -34, 7], [11, -42, 9], [25, -46, 6]]) blob(ctx, x, y, r, r * 0.85, CREAM, 1.5);
  },
  tollhouse(ctx) {
    shape(ctx, [[-32, 24], [-32, -4], [-4, -4], [-4, 24]], '#e8c58f');
    shape(ctx, [[-37, -3], [-18, -24], [1, -3]], '#b9697c');
    shape(ctx, [[-23, 24], [-23, 9], [-13, 9], [-13, 24]], '#7a534a', 1.5);
    line(ctx, [[8, 24], [8, 0]], INK, 5);
    line(ctx, [[8, 4], [40, -8]], INK, 9);
    line(ctx, [[8, 4], [40, -8]], CREAM, 5);
    for (const t of [0.25, 0.65]) line(ctx, [[8 + 32 * t, 4 - 12 * t], [13 + 32 * t, 2.1 - 12 * t]], '#e03a68', 5);
  },
  bridge(ctx) {
    ellipse(ctx, 0, 22, 38, 9, '#3a5570');
    shape(ctx, [[-40, 22], [-36, 2], [36, 2], [40, 22], [24, 22], [16, 10], [-16, 10], [-24, 22]], '#a89aa6');
    shape(ctx, [[-20, -24], [20, -24], [20, -9], [-20, -9]], '#77687c');
    briar(ctx, 0, 24, 7);
  },
  chasm(ctx) {
    polygon(ctx, [[-14, -8], [14, -8], [8, 26], [-8, 26]], '#241c33');
    shape(ctx, [[-40, -10], [-12, -12], [-18, 4], [-10, 26], [-40, 26]], '#8d7f8e');
    shape(ctx, [[40, -10], [12, -12], [17, 6], [9, 26], [40, 26]], '#8d7f8e');
    for (const [x, y] of [[-5, 10], [5, -4], [-2, -20]]) line(ctx, [[x, y + 8], [x + 4, y], [x, y - 8]], CREAM, 3);
    blob(ctx, 0, -30, 7, 7, '#e6436e');
  },
  lighthouse(ctx) {
    polygon(ctx, [[0, -27], [-42, -42], [-42, -14]], 'rgba(255,230,150,0.35)');
    polygon(ctx, [[0, -27], [42, -42], [42, -14]], 'rgba(255,230,150,0.35)');
    shape(ctx, [[-13, 24], [-8, -20], [8, -20], [13, 24]], CREAM);
    for (const y of [-8, 10]) shape(ctx, [[-10, y], [10, y], [11, y + 8], [-11, y + 8]], '#e03a68', 1.5);
    shape(ctx, [[-7, -20], [-7, -33], [7, -33], [7, -20]], '#ffcf6a');
    shape(ctx, [[-10, -33], [0, -43], [10, -33]], '#565064');
  },
  summit(ctx) {
    shape(ctx, [[-44, 26], [-6, -30], [4, -18], [14, -28], [44, 26]], '#6d6890');
    polygon(ctx, [[-18, -12], [-6, -30], [4, -18], [14, -28], [23, -11], [10, -15], [2, -7], [-6, -16]], CREAM);
    blob(ctx, 30, -34, 11, 11, '#ffe9a6');
    ellipse(ctx, 35, -37, 9, 9, '#3b3f6e');
    for (const [x, y] of [[-30, -28], [-18, -42], [46, -18]]) blob(ctx, x, y, 2.5, 2.5, '#ffe9a6', 0);
  },
  copse(ctx, theme) {
    for (const [x, high] of [[-18, 30], [2, 46], [22, 26]]) {
      shape(ctx, [[x - 12, 24], [x, 24 - high], [x + 12, 24]], theme.pine[0]);
    }
  },
};

export function drawLandmark(ctx, kind, theme) {
  ellipse(ctx, 0, 25, 40, 8, 'rgba(30,22,45,0.22)');
  (DRAW[kind] ?? DRAW.copse)(ctx, theme);
}
