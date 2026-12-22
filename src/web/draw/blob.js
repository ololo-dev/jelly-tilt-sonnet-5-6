// A jelly: its outline is exactly the ring the physics moves.
import { heightAt } from '../../core/level.js';
import { clamp } from '../../core/math.js';
import { centre } from '../../core/softbody.js';
import { enterWorld, scaleOf, toScreen } from '../camera.js';
import { drawFace } from './face.js';
import { INK, closedCurve, ellipse, scatter, stroke } from './paint.js';

const span = (values) => Math.max(...values) - Math.min(...values);

// A soft contact shadow on the ground under the blob, fading as it rises.
function shadow(ctx, geometry, blob) {
  const c = centre(blob);
  const x = clamp(c.x, geometry.minX + 0.05, geometry.maxX - 0.05);
  const ground = heightAt(geometry, x);
  const near = clamp(1 - (c.y - ground - blob.radius) / 3, 0, 1);
  if (near === 0 || ground < geometry.lowest) return;
  const ahead = heightAt(geometry, x + 0.2);
  const slope = ahead === null || Math.abs(ahead - ground) > 0.3 ? 0 : Math.atan2(ahead - ground, 0.2);
  ellipse(ctx, x, ground - 0.02, span(blob.x) * 0.48 * (0.6 + near * 0.4), 0.09, `rgba(16,24,26,${0.45 * near})`, slope);
}

// One seed for every berry's worth of body, riding on the ring so they show it rolling.
function seeds(ctx, blob, c) {
  const random = scatter(blob.size * 7 + 3);
  for (let i = 1; i < blob.size; i++) {
    const point = Math.floor(((i + random() * 0.5) / (blob.size - 1)) * blob.n) % blob.n;
    const depth = 0.66 + random() * 0.16;
    const x = c.x + (blob.x[point] - c.x) * depth;
    const y = c.y + (blob.y[point] - c.y) * depth;
    ellipse(ctx, x, y, 0.1, 0.1, '#4b3f9e');
    ellipse(ctx, x - 0.03, y + 0.03, 0.035, 0.035, '#c4ccff');
  }
}

function body(ctx, blob) {
  const c = centre(blob);
  const r = blob.radius;
  closedCurve(ctx, blob.x, blob.y);
  const jelly = ctx.createRadialGradient(c.x - r * 0.36, c.y + r * 0.4, r * 0.1, c.x, c.y, r * 1.36);
  jelly.addColorStop(0, '#ff8ea4');
  jelly.addColorStop(0.55, '#e6436e');
  jelly.addColorStop(1, '#b32a5c');
  ctx.fillStyle = jelly;
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (const [point, depth, size] of [[2, 0.72, 0.1], [7, 0.66, 0.06], [13, 0.78, 0.084]]) {
    ellipse(ctx, c.x + (blob.x[point] - c.x) * depth, c.y + (blob.y[point] - c.y) * depth, size * r, size * r, 'rgba(255,214,224,0.5)');
  }
  seeds(ctx, blob, c);
  // Light bounced up from the grass.
  closedCurve(ctx, blob.x, blob.y.map((y) => y + r * 0.18));
  ctx.rect(c.x - r * 4, c.y - r * 4, r * 8, r * 8);
  ctx.fillStyle = 'rgba(255,190,140,0.35)';
  ctx.fill('evenodd');
  ctx.restore();
  closedCurve(ctx, blob.x, blob.y);
  stroke(ctx, INK, 0.065);
}

// A two-leaf sprout on the crown that lags behind the movement.
function sprout(ctx, blob, velocity, time) {
  const c = centre(blob);
  let top = c.y;
  for (let i = 0; i < blob.n; i++) if (Math.abs(blob.x[i] - c.x) < 0.2) top = Math.max(top, blob.y[i]);
  const lean = clamp(-velocity.x * 0.05, -0.2, 0.2) + Math.sin(time * 2.3 + blob.id) * 0.025;
  const lift = clamp(-velocity.y * 0.03, -0.1, 0.12);
  const tip = { x: c.x + lean, y: top + 0.2 + lift };
  ctx.beginPath();
  ctx.moveTo(c.x, top - 0.02);
  ctx.quadraticCurveTo(c.x, top + 0.12, tip.x, tip.y);
  stroke(ctx, INK, 0.075);
  stroke(ctx, '#6f9a45', 0.035);
  for (const side of [-1, 1]) {
    ellipse(ctx, tip.x + side * 0.1, tip.y + 0.035, 0.12, 0.06, '#9bc25a', side * 0.45);
    stroke(ctx, INK, 0.03);
  }
}

// Soft highlights, fixed to the light in the upper left rather than to the ring.
function shine(ctx, r) {
  ellipse(ctx, -0.5 * r, -0.56 * r, 0.2 * r, 0.11 * r, 'rgba(255,255,255,0.8)', -0.7);
  ellipse(ctx, -0.7 * r, -0.27 * r, 0.055 * r, 0.055 * r, 'rgba(255,255,255,0.7)');
}

// How big a grown jelly is, under its chin.
function badge(ctx, u, size) {
  ellipse(ctx, 0, 0.72 * u, 0.3 * u, 0.27 * u, '#fff7e8');
  stroke(ctx, INK, u * 0.06);
  ctx.fillStyle = INK;
  ctx.font = `800 ${u * 0.42}px ui-rounded, system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(size), 0, 0.74 * u);
}

// The light a jelly carries in the dark.
function glow(ctx, blob, halo) {
  const c = centre(blob);
  const r = blob.radius * 2.6;
  const light = ctx.createRadialGradient(c.x, c.y, blob.radius * 0.8, c.x, c.y, r);
  light.addColorStop(0, `rgba(${halo},0.22)`);
  light.addColorStop(1, `rgba(${halo},0)`);
  ctx.fillStyle = light;
  ctx.fillRect(c.x - r, c.y - r, r * 2, r * 2);
}

export function drawBlob(ctx, { camera, view, ratio, geometry, halo }, blob, { velocity, mood, time, look }) {
  enterWorld(ctx, camera, view, ratio);
  if (halo) glow(ctx, blob, halo);
  shadow(ctx, geometry, blob);
  sprout(ctx, blob, velocity, time);
  body(ctx, blob);

  const c = centre(blob);
  const squash = clamp(Math.sqrt(span(blob.x) / span(blob.y)), 0.75, 1.35);
  const at = toScreen(camera, view, c.x, c.y);
  const scale = scaleOf(camera, view);
  const r = scale * blob.radius;
  // The face grows more slowly than the body.
  const u = scale * 0.5 * blob.size ** 0.32;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.translate(at.x, at.y);
  ctx.scale(squash, 1 / squash);
  shine(ctx, r);
  ctx.translate(look.x * r * 0.14, look.y * r * 0.08 - (blob.size > 1 ? u * 0.15 : 0));
  drawFace(ctx, u, mood, look, time);
  if (blob.size > 1) badge(ctx, u, blob.size);
}
