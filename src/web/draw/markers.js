// Arrows at the edge of the screen pointing to blobs that are out of view.
import { centre } from '../../core/softbody.js';
import { clamp } from '../../core/math.js';
import { toScreen } from '../camera.js';
import { INK, ellipse, polygon, stroke } from './paint.js';

export function offscreen(camera, view, blobs) {
  const margin = 26;
  return blobs
    .map((blob) => ({ blob, c: centre(blob) }))
    .map(({ blob, c }) => ({ size: blob.size, at: toScreen(camera, view, c.x, c.y) }))
    .filter(({ at }) => at.x < 0 || at.x > view.width || at.y < 0 || at.y > view.height)
    .map(({ size, at }) => ({
      size,
      x: clamp(at.x, margin, view.width - margin),
      y: clamp(at.y, margin + view.height * 0.2, view.height * 0.75),
      angle: Math.atan2(at.y - view.pivotY, at.x - view.pivotX),
    }));
}

export function drawMarkers(ctx, camera, view, ratio, blobs) {
  for (const { x, y, angle, size } of offscreen(camera, view, blobs)) {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.translate(x, y);
    ctx.save();
    ctx.rotate(angle);
    polygon(ctx, [[24, 0], [10, -11], [10, 11]], '#e03a68');
    stroke(ctx, INK, 2.5);
    ctx.restore();
    ellipse(ctx, 0, 0, 14, 14, '#e03a68');
    stroke(ctx, INK, 2.5);
    ctx.fillStyle = '#fff7e8';
    ctx.font = '800 15px ui-rounded, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(size), 0, 1);
  }
}
