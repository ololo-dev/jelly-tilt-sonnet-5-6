// Where the level sits on the screen. The whole world leans by the tilt around
// a pivot, so that screen-down is where gravity pulls.
import { clamp } from '../core/math.js';

const WIDEST = 0.6; // the furthest the camera steps back to keep blobs in view

export function viewport(width, height) {
  // Pixels per metre: about 15 m across on a wide screen, 8.5 m on a phone held upright.
  const scale = Math.sqrt(width * height) / 11.4;
  return { width, height, scale, pivotX: width / 2, pivotY: height * 0.6 };
}

export const createCamera = () => ({ x: null, y: null, zoom: 1, tilt: 0 });

const spread = (values) => [Math.min(...values), Math.max(...values)];

// The zoom and centre that show every blob; if they cannot all fit, the camera
// stays with the biggest one (the one nearest the flag among equals).
function aim(view, level, blobs) {
  const [left, right] = spread(blobs.flatMap((b) => [b.x - b.r, b.x + b.r]));
  const [low, high] = spread(blobs.flatMap((b) => [b.y - b.r, b.y + b.r]));
  const biggest = Math.max(...blobs.map((b) => b.r));
  const fit = Math.min(
    1 / (1 + (biggest - 0.5) * 0.25),
    view.width / ((right - left + 2) * view.scale),
    (view.height * 0.5) / ((high - low + 1) * view.scale),
  );
  const zoom = Math.max(WIDEST, fit);
  const lead = blobs.reduce((a, b) => (b.r > a.r || (b.r === a.r && b.x > a.x) ? b : a));
  const all = fit >= WIDEST;
  const x = all ? (left + right) / 2 + (blobs.length === 1 ? clamp(lead.vx * 0.45, -2.5, 2.5) : 0) : lead.x;
  const y = all ? (low + high) / 2 : lead.y;
  // Near the ends, show less cliff, but never leave a blob far off centre.
  const half = view.width / 2 / (view.scale * zoom);
  const [lo, hi] = [half * 0.5, level.maxX - half * 0.5];
  // Low down the view holds still as jelly hops; high up it climbs with them.
  return { x: lo < hi ? clamp(x, lo, hi) : level.maxX / 2, y: Math.max(y * 0.6 + 1.2, y - 1), zoom };
}

// Eases towards the blobs ({x, y, r, vx}); jumps straight there on the first
// frame. Blobs dropping out of the level are not followed down.
export function follow(camera, view, level, blobs, dt) {
  const seen = blobs.filter((b) => b.y > level.lowest - 1.5);
  if (seen.length) ease(camera, aim(view, level, seen), dt);
}

// Once everyone is home: the flag, set low enough to be seen under the card.
export function settle(camera, view, flag, dt) {
  ease(camera, { x: flag.x, y: flag.y + (view.height * 0.22) / view.scale, zoom: 1 }, dt);
}

function ease(camera, target, dt) {
  const first = camera.x === null;
  const t = first ? 1 : 1 - Math.exp(-dt * 4);
  for (const key of ['x', 'y', 'zoom']) camera[key] = first ? target[key] : camera[key] + (target[key] - camera[key]) * t;
}

export const scaleOf = (camera, view) => view.scale * (camera.zoom ?? 1);

// Screen pixel of a world point.
export function toScreen(camera, view, wx, wy) {
  const scale = scaleOf(camera, view);
  const dx = (wx - camera.x) * scale;
  const dy = (camera.y - wy) * scale;
  const c = Math.cos(camera.tilt);
  const s = Math.sin(camera.tilt);
  return { x: view.pivotX + dx * c - dy * s, y: view.pivotY + dx * s + dy * c };
}

// Switches ctx to metres with y up, leaning. `parallax` < 1 makes far scenery
// drift more slowly; `ratio` is the device pixel ratio.
export function enterWorld(ctx, camera, view, ratio, parallax = 1) {
  const scale = scaleOf(camera, view);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.translate(view.pivotX, view.pivotY);
  ctx.rotate(camera.tilt);
  ctx.scale(scale, -scale);
  ctx.translate(-camera.x * parallax, -camera.y * parallax);
}
