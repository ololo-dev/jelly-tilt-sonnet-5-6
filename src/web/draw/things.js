// How the things in the way look. Each reads as what it is before it is
// touched: a fat cap to bounce on, rising air, hooked briars, a plank on a rail.
import { deckAt, surfaceAt } from '../../core/things/ferry.js';
import { INK, ellipse, polygon, scatter, stroke } from './paint.js';

// A toadstool. `give` is how far its cap is pushed down just now (-1..1); a
// stronger one wears more rings under it.
function spring(ctx, { x, y, width, kick, index }, { squash, time }) {
  const since = squash.get(index);
  const give = since === undefined ? 0 : Math.cos(since * 22) * Math.exp(-since * 7);
  const mid = x + width / 2;
  const foot = y - 0.3;
  const rim = y - 0.17 - 0.09 * give;
  const top = y + 0.06 - 0.2 * give;
  polygon(ctx, [[mid - width * 0.2, foot - 0.08], [mid - width * 0.13, rim], [mid + width * 0.13, rim], [mid + width * 0.2, foot - 0.08]], '#fdf0d5');
  stroke(ctx, INK, 0.045);
  for (let i = 0; i < (kick > 8 ? 3 : 1); i++) {
    ellipse(ctx, mid, foot + 0.02 + i * 0.05, width * 0.22, 0.03, '#e8743b');
  }
  const half = width / 2 + 0.1 + 0.06 * give;
  ctx.beginPath();
  ctx.moveTo(mid - half, rim);
  ctx.bezierCurveTo(mid - half, top + 0.3, mid + half, top + 0.3, mid + half, rim);
  ctx.quadraticCurveTo(mid, rim - 0.12, mid - half, rim);
  ctx.fillStyle = '#ffa624';
  ctx.fill();
  stroke(ctx, INK, 0.07);
  for (const [dx, dy, r] of [[-0.5, 0.06, 0.1], [0.05, 0.16, 0.14], [0.55, 0.05, 0.09]]) {
    ellipse(ctx, mid + dx * half, rim + dy * (1 - give * 0.5), r, r * 0.55, '#fff6df');
  }
  // Little chevrons bouncing above say which way it sends you.
  const lift = Math.sin(time * 4 + x) * 0.05;
  for (let i = 0; i < (kick > 8 ? 2 : 1); i++) {
    const at = y + 0.42 + i * 0.22 + lift;
    ctx.beginPath();
    ctx.moveTo(mid - 0.2, at);
    ctx.lineTo(mid, at + 0.15);
    ctx.lineTo(mid + 0.2, at);
    stroke(ctx, 'rgba(255,246,223,0.85)', 0.07);
  }
}

// A grate with air rising out of it: streaks and leaves that climb and fade.
function wind(ctx, { x, y, width, height, fx, fy }, { time }) {
  const strength = Math.hypot(fx, fy) || 1;
  const [ux, uy] = [fx / strength, fy / strength];
  const fade = ctx.createLinearGradient(x, y, x + ux * height, y + uy * height);
  fade.addColorStop(0, 'rgba(255,255,255,0.42)');
  fade.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(x, y, width, height);
  const random = scatter(Math.round(x * 7));
  for (let i = 0; i < Math.round(width * height * 1.1) + 3; i++) {
    const run = (random() + time * (0.45 + random() * 0.3)) % 1;
    const at = x + 0.15 + random() * (width - 0.3) + Math.sin(time * 3 + i) * 0.08;
    const up = y + run * height;
    const alpha = Math.sin(run * Math.PI);
    if (i % 5 === 0) {
      ellipse(ctx, at, up, 0.11, 0.055, `rgba(108,160,72,${alpha})`, time * 4 + i);
      continue;
    }
    ctx.beginPath();
    ctx.moveTo(at, up);
    ctx.quadraticCurveTo(at + 0.14 * uy + ux * 0.25, up + uy * 0.25 - 0.14 * ux, at + ux * 0.55, up + uy * 0.55);
    stroke(ctx, `rgba(255,255,255,${alpha})`, 0.06);
  }
  ctx.beginPath();
  ctx.roundRect(x - 0.12, y - 0.1, width + 0.24, 0.24, 0.1);
  ctx.fillStyle = '#55677a';
  ctx.fill();
  stroke(ctx, INK, 0.06);
  for (let at = x + 0.15; at < x + width - 0.1; at += 0.3) {
    polygon(ctx, [[at, y - 0.04], [at + 0.13, y - 0.04], [at + 0.18, y + 0.09], [at + 0.05, y + 0.09]], '#22303f');
  }
}

// A dark mound of bramble bristling with long pale spikes.
function thorns(ctx, { x, y, width }) {
  const random = scatter(Math.round(x * 13));
  const mounds = Math.max(1, Math.round(width / 0.55));
  const each = width / mounds;
  for (let m = 0; m < mounds; m++) {
    const mid = x + (m + 0.5) * each;
    for (let i = 0; i < 7; i++) {
      // Spikes fan out from the middle of the mound, up and to both sides.
      const a = 0.25 + (i / 6) * 2.64 + (random() - 0.5) * 0.25;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const reach = (i % 2 ? 0.82 : 0.66) * (0.9 + random() * 0.2);
      polygon(ctx, [[mid + s * 0.14, y + 0.08 - c * 0.14], [mid + c * reach, y + 0.08 + s * reach], [mid - s * 0.14, y + 0.08 + c * 0.14]], '#fff1dc');
      stroke(ctx, INK, 0.035);
    }
    ellipse(ctx, mid, y + 0.08, each * 0.52, 0.23, '#8a2450');
    stroke(ctx, INK, 0.06);
    ellipse(ctx, mid - each * 0.14, y + 0.17, each * 0.14, 0.07, '#b8426c');
  }
}

// The route: a dotted line between two pegs, so that the plank is plainly going somewhere.
function rail(ctx, { from, to, width }) {
  const drop = 0.55;
  const ends = [from, to].map(([x, y]) => [x + width / 2, y - drop]);
  ctx.save();
  ctx.setLineDash([0.16, 0.2]);
  ctx.beginPath();
  ctx.moveTo(...ends[0]);
  ctx.lineTo(...ends[1]);
  stroke(ctx, 'rgba(255,250,235,0.9)', 0.09);
  ctx.restore();
  for (const [x, y] of ends) {
    ellipse(ctx, x, y, 0.14, 0.14, '#ffd45c');
    stroke(ctx, INK, 0.045);
  }
}

function ferry(ctx, thing, { clock }) {
  rail(ctx, thing);
  const deck = { ...deckAt(thing, clock), width: thing.width };
  const { x, y, width } = deck;
  const top = Array.from({ length: 13 }, (_, i) => {
    const at = x + (width * i) / 12;
    return [at, surfaceAt(deck, at).y + 0.01];
  });
  polygon(ctx, [[x + 0.1, y - 0.3], [x + width - 0.1, y - 0.3], ...top.reverse()], '#d79a58');
  stroke(ctx, INK, 0.06);
  for (const at of [0.25, 0.5, 0.75]) {
    ctx.beginPath();
    ctx.moveTo(x + width * at, y - 0.28);
    ctx.lineTo(x + width * at, y - 0.02);
    stroke(ctx, '#8a5a35', 0.04);
  }
  // Two wheels under it that turn as it goes.
  for (const at of [x + 0.35, x + width - 0.35]) {
    ellipse(ctx, at, y - 0.38, 0.17, 0.17, '#6b6478');
    stroke(ctx, INK, 0.05);
    const turn = (x + y) * 6;
    ctx.beginPath();
    ctx.moveTo(at - Math.cos(turn) * 0.14, y - 0.38 - Math.sin(turn) * 0.14);
    ctx.lineTo(at + Math.cos(turn) * 0.14, y - 0.38 + Math.sin(turn) * 0.14);
    stroke(ctx, '#fff1dc', 0.045);
  }
}

// Briars stand in front of the jellies that touch them; the rest behind.
const LAYERS = { back: { ferry, spring, wind }, front: { thorns } };

export function drawThings(ctx, things, layer, scene) {
  for (const thing of things) LAYERS[layer][thing.kind]?.(ctx, thing, scene);
}
