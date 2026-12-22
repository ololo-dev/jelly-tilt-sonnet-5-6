// Closed outlines given as matching arrays of x and y.
import { clamp, length } from './math.js';

export function inPolygon(xs, ys, px, py) {
  let within = false;
  for (let i = 0, j = xs.length - 1; i < xs.length; j = i++) {
    if (ys[i] > py !== ys[j] > py && px < ((xs[j] - xs[i]) * (py - ys[i])) / (ys[j] - ys[i]) + xs[i]) {
      within = !within;
    }
  }
  return within;
}

// The edge i–j closest to a point: how far along it (t) and the way to the point.
export function nearestEdge(xs, ys, px, py) {
  let best = null;
  for (let i = 0; i < xs.length; i++) {
    const j = (i + 1) % xs.length;
    const ex = xs[j] - xs[i];
    const ey = ys[j] - ys[i];
    const t = clamp(((px - xs[i]) * ex + (py - ys[i]) * ey) / (ex * ex + ey * ey), 0, 1);
    const dx = px - xs[i] - ex * t;
    const dy = py - ys[i] - ey * t;
    const d = length(dx, dy);
    if (!best || d < best.d) best = { i, j, t, dx, dy, d };
  }
  return best;
}

// Positive when the points run counter-clockwise.
export function signedArea(xs, ys) {
  let sum = 0;
  for (let i = 0, j = xs.length - 1; i < xs.length; j = i++) sum += xs[j] * ys[i] - xs[i] * ys[j];
  return sum / 2;
}
