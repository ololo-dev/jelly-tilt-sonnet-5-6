// A blob: a ring of mass points. Neighbours and second neighbours are joined by
// damped springs, and the gas inside pushes every edge outwards. A blob of size
// n holds n times the body of a single: √n times as wide, n times as heavy.
import { cos, length, sin } from './math.js';
import { signedArea } from './polygon.js';

export const BODY = {
  points: 20, // on a single; bigger blobs have more, at the same spacing
  maxPoints: 48,
  radius: 0.5, // of a single
  mass: 1, // of a single
  pressure: 22, // N per metre of outline at rest area, for a single
  edgeStiffness: 420,
  bendStiffness: 70,
  springDamping: 1.1,
  wobbleDamping: 2.4, // 1/s, damps deformation but not rolling
  growth: 0.07, // share of the missing radius gained each step
  coreFrom: 3, // blobs this big have a firm middle and cannot be squeezed thin
  rockCore: 0.94, // how close it comes to rock, as a share of the radius
  groundCore: 0.66, // ...and to the ground, which lets a landing squash it well
};

const TAU = 2 * 3.141592653589793;

export const radiusOf = (size) => BODY.radius * Math.sqrt(size);
const pointsFor = (size) => Math.min(BODY.maxPoints, Math.round(BODY.points * Math.sqrt(size)));

function shell(size, x, y, vx, vy) {
  const n = x.length;
  return { size, n, x, y, vx, vy, fx: new Float64Array(n), fy: new Float64Array(n), radius: 0, airborne: 0, sore: 0 };
}

// Stiffness, rest lengths and gas for the blob's present radius.
function tune(blob) {
  const { n, radius } = blob;
  const scale = radius / BODY.radius;
  const stiff = scale * scale;
  const pressure = BODY.pressure * scale;
  const [edgeK, bendK] = [BODY.edgeStiffness * stiff, BODY.bendStiffness * stiff];
  const chord = (skip) => 2 * radius * sin((skip * TAU) / n / 2);
  blob.pointMass = (blob.size * BODY.mass) / n;
  blob.restArea = (n / 2) * radius * radius * sin(TAU / n);
  blob.pressure = pressure;
  blob.damping = BODY.springDamping * scale;
  blob.springs = [
    // The gas stretches the outline; start the edge springs short enough that
    // the two balance at exactly the rest radius.
    { skip: 1, k: edgeK, rest: chord(1) - (pressure * radius) / edgeK },
    { skip: 2, k: bendK, rest: chord(2) },
  ];
  return blob;
}

export function createBlob(cx, cy, size = 1, { vx = 0, vy = 0, radius = radiusOf(size) } = {}) {
  const n = pointsFor(size);
  const x = new Float64Array(n);
  const y = new Float64Array(n);
  // Points of a circle built by repeated rotation, so no large angles are needed.
  const [c, s] = [cos(TAU / n), sin(TAU / n)];
  let ux = 0;
  let uy = -1;
  for (let i = 0; i < n; i++) {
    x[i] = cx + ux * radius;
    y[i] = cy + uy * radius;
    [ux, uy] = [ux * c - uy * s, ux * s + uy * c];
  }
  const blob = shell(size, x, y, new Float64Array(n).fill(vx), new Float64Array(n).fill(vy));
  blob.radius = radius;
  return tune(blob);
}

// `count` points spread evenly along the outline, carrying its motion.
function resample({ n, x, y, vx, vy }, count) {
  const lengths = Array.from({ length: n }, (_, i) => length(x[(i + 1) % n] - x[i], y[(i + 1) % n] - y[i]));
  const step = lengths.reduce((a, b) => a + b, 0) / count;
  const out = [x, y, vx, vy].map(() => new Float64Array(count));
  let edge = 0;
  let before = 0;
  for (let k = 0; k < count; k++) {
    while (before + lengths[edge] < k * step && edge < n - 1) before += lengths[edge++];
    const t = (k * step - before) / lengths[edge];
    [x, y, vx, vy].forEach((from, a) => {
      out[a][k] = from[edge] + (from[(edge + 1) % n] - from[edge]) * t;
    });
  }
  return out;
}

// Changes a blob's size in place; its body swells or shrinks to it over a few steps.
export function resize(blob, size) {
  const count = pointsFor(size);
  const [x, y, vx, vy] = resample(blob, count);
  Object.assign(blob, shell(size, x, y, vx, vy), { radius: blob.radius, airborne: blob.airborne, sore: blob.sore });
  return tune(blob);
}

export function swell(blob) {
  const target = radiusOf(blob.size);
  if (blob.radius === target) return;
  const gap = target - blob.radius;
  blob.radius = Math.abs(gap) < 0.001 ? target : blob.radius + gap * BODY.growth;
  tune(blob);
}

export const coreOf = (blob, share) => (blob.size >= BODY.coreFrom ? blob.radius * share : 0);

export const area = ({ x, y }) => signedArea(x, y);

function average(values) {
  let sum = 0;
  for (const v of values) sum += v;
  return sum / values.length;
}

export const centre = (blob) => ({ x: average(blob.x), y: average(blob.y) });
export const velocity = (blob) => ({ x: average(blob.vx), y: average(blob.vy) });

function springForces(blob, { skip, k, rest }) {
  const { n, x, y, vx, vy, fx, fy, damping } = blob;
  for (let i = 0; i < n; i++) {
    const j = (i + skip) % n;
    const dx = x[j] - x[i];
    const dy = y[j] - y[i];
    const len = length(dx, dy) || 1e-9;
    const closing = ((vx[j] - vx[i]) * dx + (vy[j] - vy[i]) * dy) / len;
    const f = (k * (len - rest) + damping * closing) / len;
    fx[i] += dx * f;
    fy[i] += dy * f;
    fx[j] -= dx * f;
    fy[j] -= dy * f;
  }
}

function pressureForces(blob, squat) {
  const { n, x, y, fx, fy } = blob;
  const rest = blob.restArea * (1 - squat);
  const ratio = rest / Math.max(area(blob), rest * 0.3);
  // Steeper than an ideal gas, so the blob keeps its volume under load.
  const p = blob.pressure * ratio * ratio * ratio;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    // Outward normal of a counter-clockwise edge, already scaled by its length.
    const px = ((y[j] - y[i]) * p) / 2;
    const py = ((x[i] - x[j]) * p) / 2;
    fx[i] += px;
    fy[i] += py;
    fx[j] += px;
    fy[j] += py;
  }
}

// Semi-implicit Euler for one substep under gravity (gx, gy). `squat` in [0, 1)
// lowers the inner volume while a bump is being charged.
export function integrate(blob, gx, gy, squat, dt) {
  const { n, x, y, vx, vy, fx, fy, pointMass } = blob;
  fx.fill(0);
  fy.fill(0);
  for (const spring of blob.springs) springForces(blob, spring);
  pressureForces(blob, squat);
  for (let i = 0; i < n; i++) {
    vx[i] += (fx[i] / pointMass + gx) * dt;
    vy[i] += (fy[i] / pointMass + gy) * dt;
    x[i] += vx[i] * dt;
    y[i] += vy[i] * dt;
  }
}

// Pulls each point's velocity towards the rigid motion (drift plus spin) of the
// whole blob.
export function dampWobble(blob, dt) {
  const { n, x, y, vx, vy } = blob;
  const c = centre(blob);
  const v = velocity(blob);
  let spin = 0;
  let inertia = 0;
  for (let i = 0; i < n; i++) {
    const rx = x[i] - c.x;
    const ry = y[i] - c.y;
    spin += rx * (vy[i] - v.y) - ry * (vx[i] - v.x);
    inertia += rx * rx + ry * ry;
  }
  const omega = spin / inertia;
  const share = BODY.wobbleDamping * dt;
  for (let i = 0; i < n; i++) {
    vx[i] += (v.x - omega * (y[i] - c.y) - vx[i]) * share;
    vy[i] += (v.y + omega * (x[i] - c.x) - vy[i]) * share;
  }
}

// Adds the same velocity to every point.
export function push({ n, vx, vy }, dvx, dvy) {
  for (let i = 0; i < n; i++) {
    vx[i] += dvx;
    vy[i] += dvy;
  }
}

// Moves the whole blob without changing its shape.
export function shift({ n, x, y }, dx, dy) {
  for (let i = 0; i < n; i++) {
    x[i] += dx;
    y[i] += dy;
  }
}
