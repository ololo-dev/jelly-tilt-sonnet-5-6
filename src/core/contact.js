// The solids acting on the points of a blob.
import { isSolid, nearestSurface } from './level.js';
import { length } from './math.js';
import { inPolygon, nearestEdge } from './polygon.js';
import { surfaceAt } from './things/ferry.js';
import { BODY, centre, coreOf, push, shift, velocity } from './softbody.js';

const FLOOR_FRICTION = 0.9;
const WALL_FRICTION = 0.08; // steep faces are slick: a spinning blob cannot climb them
const STEEP = 0.35; // a face whose normal points less upward than this is a wall
const DECK = 0.35; // how deep under a deck a point is still held up by it
const RISING = 0.4; // m/s away from a deck above which a point is not held by it

// Stops point i moving into a surface with outward normal (nx, ny) and applies
// friction along it. Returns the speed of the impact.
function respond(blob, i, nx, ny) {
  const { vx, vy } = blob;
  const vn = vx[i] * nx + vy[i] * ny;
  if (vn >= 0) return 0;
  const vt = vy[i] * nx - vx[i] * ny;
  const grip = (ny < STEEP ? WALL_FRICTION : FLOOR_FRICTION) * -vn;
  const left = Math.sign(vt) * Math.max(0, Math.abs(vt) - grip);
  vx[i] = -ny * left;
  vy[i] = nx * left;
  return -vn;
}

// Keeps a list of what the blob touched: how hard and which way the surface faces.
function record(touch, hit, nx, ny, x, y) {
  touch.count++;
  if (ny > 0.5) touch.floor = true;
  if (hit > touch.impact) Object.assign(touch, { impact: hit, x, y, nx, ny });
}

// `deck` is the moving floor under the blob, if it is on one.
export const newTouch = () => ({ count: 0, floor: false, deck: null, impact: 0, x: 0, y: 0, nx: 0, ny: 1 });

function collidePoints(blob, geometry, touch) {
  const { n, x, y } = blob;
  for (let i = 0; i < n; i++) {
    if (!isSolid(geometry, x[i], y[i])) continue;
    const s = nearestSurface(geometry, x[i], y[i]);
    // Point the normal from the sunk point to the surface; fall back to the face's.
    const nx = s.d > 1e-6 ? (s.x - x[i]) / s.d : s.nx;
    const ny = s.d > 1e-6 ? (s.y - y[i]) / s.d : s.ny;
    x[i] = s.x;
    y[i] = s.y;
    record(touch, respond(blob, i, nx, ny), nx, ny, s.x, s.y);
  }
}

// A corner that slipped between two points pushes that edge back off itself.
function collideCorners(blob, geometry, touch) {
  const c = centre(blob);
  for (const corner of geometry.corners) {
    if (length(corner.x - c.x, corner.y - c.y) > blob.radius * 2) continue;
    if (!inPolygon(blob.x, blob.y, corner.x, corner.y)) continue;
    const { i, j, dx, dy, d } = nearestEdge(blob.x, blob.y, corner.x, corner.y);
    if (d < 1e-6) continue;
    const nx = dx / d;
    const ny = dy / d;
    for (const k of [i, j]) {
      blob.x[k] += dx;
      blob.y[k] += dy;
      record(touch, respond(blob, k, nx, ny), nx, ny, corner.x, corner.y);
    }
  }
}

// The firm middle of a big blob never comes closer to these faces than `core`.
function keepCore(blob, segments, core) {
  if (core === 0 || segments.length === 0) return;
  const c = centre(blob);
  const s = nearestSurface({ segments }, c.x, c.y);
  if (s.d >= core || s.d < 1e-6) return;
  const nx = (c.x - s.x) / s.d;
  const ny = (c.y - s.y) / s.d;
  shift(blob, nx * (core - s.d), ny * (core - s.d));
  const v = velocity(blob);
  const into = v.x * nx + v.y * ny;
  if (into < 0) push(blob, -into * nx, -into * ny);
}

// A moving deck holds up the points of a blob that is above it, and lends them
// its own motion.
function collideDeck(blob, deck, touch) {
  if (centre(blob).y < deck.y) return;
  const { n, x, y } = blob;
  push(blob, -deck.vx, -deck.vy);
  for (let i = 0; i < n; i++) {
    // Only what is coming down onto it: a lift on its way down slips past.
    if (blob.vy[i] > RISING || x[i] < deck.x || x[i] > deck.x + deck.width || y[i] < deck.y - DECK) continue;
    const top = surfaceAt(deck, x[i]);
    if (y[i] > top.y) continue; // level with it counts: flush ground is under both
    y[i] = top.y;
    record(touch, respond(blob, i, top.nx, top.ny), top.nx, top.ny, x[i], top.y);
    touch.deck = deck;
  }
  push(blob, deck.vx, deck.vy);
}

export function collide(blob, geometry, decks, touch) {
  collidePoints(blob, geometry, touch);
  collideCorners(blob, geometry, touch);
  for (const deck of decks) collideDeck(blob, deck, touch);
  keepCore(blob, geometry.ground, coreOf(blob, BODY.groundCore));
  keepCore(blob, geometry.rockFaces, coreOf(blob, BODY.rockCore));
}
