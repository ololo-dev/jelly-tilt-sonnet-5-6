// Blobs against blobs: they push apart, and can be told to be touching.
import { length } from './math.js';
import { inPolygon, nearestEdge } from './polygon.js';
import { centre } from './softbody.js';

export const TOUCH = 0.08; // outlines this close count as touching

function near(a, b) {
  const p = centre(a);
  const q = centre(b);
  return length(p.x - q.x, p.y - q.y) < (a.radius + b.radius) * 1.4 + TOUCH;
}

// Moves point i of `a` out of `b`, sharing the correction by their sizes.
function eject(a, i, b, share) {
  const edge = nearestEdge(b.x, b.y, a.x[i], a.y[i]);
  if (edge.d < 1e-6) return;
  const { i: p, j: q, t, d } = edge;
  const nx = -edge.dx / d;
  const ny = -edge.dy / d;
  const other = 1 - share;
  a.x[i] += nx * d * share;
  a.y[i] += ny * d * share;
  for (const [k, part] of [[p, 1 - t], [q, t]]) {
    b.x[k] -= nx * d * other * part;
    b.y[k] -= ny * d * other * part;
  }
  const rel = (a.vx[i] - b.vx[p] * (1 - t) - b.vx[q] * t) * nx + (a.vy[i] - b.vy[p] * (1 - t) - b.vy[q] * t) * ny;
  if (rel >= 0) return;
  a.vx[i] -= nx * rel * share;
  a.vy[i] -= ny * rel * share;
  for (const [k, part] of [[p, 1 - t], [q, t]]) {
    b.vx[k] += nx * rel * other * part;
    b.vy[k] += ny * rel * other * part;
  }
}

function separate(a, b) {
  const share = b.size / (a.size + b.size);
  for (let i = 0; i < a.n; i++) {
    if (inPolygon(b.x, b.y, a.x[i], a.y[i])) eject(a, i, b, share);
  }
}

export function collideBlobs(blobs) {
  for (let i = 0; i < blobs.length; i++) {
    for (let j = i + 1; j < blobs.length; j++) {
      if (!near(blobs[i], blobs[j])) continue;
      separate(blobs[i], blobs[j]);
      separate(blobs[j], blobs[i]);
    }
  }
}

// Is (px, py) within `reach` of the blob, inside or out?
export function reaches(blob, px, py, reach) {
  return inPolygon(blob.x, blob.y, px, py) || nearestEdge(blob.x, blob.y, px, py).d <= reach;
}

export function touching(a, b) {
  return near(a, b) && a.x.some((x, i) => reaches(b, x, a.y[i], TOUCH));
}
