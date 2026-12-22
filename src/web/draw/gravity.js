// When the picture does not lean, this shows which way gravity pulls: a dial at
// the side of the screen, and a short arrow under every jelly.
import { centre } from '../../core/softbody.js';
import { toScreen, scaleOf } from '../camera.js';
import { INK, ellipse, polygon, stroke } from './paint.js';

// An arrow from (0, 0), pointing down the screen.
function arrow(ctx, from, to, width, color) {
  const head = width * 2.4;
  polygon(ctx, [[-width, from], [width, from], [width, to - head], [head, to - head], [0, to], [-head, to - head], [-width, to - head]], color);
  stroke(ctx, INK, 2);
}

export function drawGravity(ctx, camera, view, ratio, { tilt, blobs }) {
  for (const blob of blobs) {
    const c = centre(blob);
    const at = toScreen(camera, view, c.x, c.y);
    const r = blob.radius * scaleOf(camera, view);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.translate(at.x, at.y);
    ctx.rotate(-tilt);
    arrow(ctx, r + 4, r + 26, 3, '#fff7e8');
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.translate(view.width - 48, Math.max(150, view.height * 0.3));
  ellipse(ctx, 0, 0, 36, 36, '#fff7e8');
  stroke(ctx, INK, 2.5);
  ctx.fillStyle = INK;
  ctx.font = '700 11px ui-rounded, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('gravity', 0, 48);
  // Level ground, for comparison, and the pull against it.
  ctx.beginPath();
  ctx.moveTo(-26, 0);
  ctx.lineTo(26, 0);
  stroke(ctx, 'rgba(42,34,51,0.35)', 2);
  ctx.rotate(-tilt);
  arrow(ctx, -24, 30, 5, '#e6436e');
}
