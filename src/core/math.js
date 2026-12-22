// Own sin/cos: Math.sin may differ between JavaScript engines in the last bit,
// and a recorded walkthrough has to replay the same everywhere.
// Accurate for |a| <= 1 rad, far beyond the 30 degrees of tilt.
export function sin(a) {
  const a2 = a * a;
  return a * (1 - (a2 / 6) * (1 - (a2 / 20) * (1 - (a2 / 42) * (1 - a2 / 72))));
}

export function cos(a) {
  const a2 = a * a;
  return 1 - (a2 / 2) * (1 - (a2 / 12) * (1 - (a2 / 30) * (1 - a2 / 56)));
}

export const length = (x, y) => Math.sqrt(x * x + y * y);

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
