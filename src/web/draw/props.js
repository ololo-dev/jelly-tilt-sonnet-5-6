// What stands in a level: berries, rock overhead, plates and gates.
import { gateOutline } from '../../core/level.js';
import { INK, ellipse, label, polygon, scatter, stroke } from './paint.js';

export function drawBerry(ctx, { x, y }, time) {
  const bob = Math.sin(time * 3 + x) * 0.035;
  const cy = y + bob;
  ellipse(ctx, x, cy, 0.34, 0.34, 'rgba(255,248,214,0.35)');
  ellipse(ctx, x, cy, 0.19, 0.19, '#4b55c8');
  stroke(ctx, INK, 0.04);
  ellipse(ctx, x - 0.06, cy + 0.07, 0.06, 0.045, '#c4ccff', 0.6);
  ellipse(ctx, x + 0.08, cy + 0.2, 0.11, 0.05, '#8fbc55', 0.6);
  stroke(ctx, INK, 0.025);
}

// Three little jellies may pass; a big one may not.
function sign(ctx, x, y) {
  ctx.beginPath();
  ctx.roundRect(x - 0.95, y - 0.45, 1.9, 0.9, 0.14);
  ctx.fillStyle = '#e8c58f';
  ctx.fill();
  stroke(ctx, INK, 0.05);
  for (const dx of [-0.62, -0.32, -0.02]) ellipse(ctx, x + dx, y - 0.14, 0.13, 0.13, '#e03a68');
  ellipse(ctx, x + 0.55, y, 0.3, 0.3, '#9b8a92');
  ctx.beginPath();
  ctx.moveTo(x + 0.3, y - 0.27);
  ctx.lineTo(x + 0.8, y + 0.27);
  ctx.moveTo(x + 0.3, y + 0.27);
  ctx.lineTo(x + 0.8, y - 0.27);
  stroke(ctx, INK, 0.08);
}

export function drawRock(ctx, outline) {
  const xs = outline.map((p) => p[0]);
  const ys = outline.map((p) => p[1]);
  const [left, right, low, high] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  ctx.save();
  polygon(ctx, outline, '#77687c');
  ctx.clip();
  const random = scatter(91);
  for (let y = low; y < high; y += 0.55) {
    for (let x = left - random() * 0.6; x < right;) {
      const w = 0.5 + random() * 0.6;
      ctx.beginPath();
      ctx.roundRect(x + 0.03, y + 0.03, w - 0.06, 0.49, 0.12);
      ctx.fillStyle = ['#8d7f8e', '#9a8a93', '#81748a'][Math.floor(random() * 3)];
      ctx.fill();
      stroke(ctx, '#54475a', 0.03);
      x += w;
    }
  }
  ctx.restore();
  polygon(ctx, outline);
  stroke(ctx, INK, 0.08);
  sign(ctx, (left + right) / 2, low + 0.75);
}

// The plate shows the size it takes to press it.
export function drawPlate(ctx, floor, { plate: [from, to], weight }, pressed) {
  const top = floor + (pressed ? 0.02 : 0.09);
  polygon(ctx, [[from, floor - 0.05], [to - 0.1, floor - 0.05], [to - 0.2, top], [from + 0.1, top]], pressed ? '#ffd45c' : '#d9c7a8');
  stroke(ctx, INK, 0.04);
  // A picture of the jelly it asks for, carrying its size.
  const x = (from + to) / 2;
  ellipse(ctx, x, floor - 0.66, 0.62, 0.5, '#e6436e');
  stroke(ctx, INK, 0.06);
  ellipse(ctx, x, floor - 0.66, 0.32, 0.32, '#fff7e8');
  label(ctx, String(weight), x, floor - 0.68, 0.48, INK);
}

// A palisade that sinks away once its plate is pressed (`sunk` from 0 to 1).
export function drawGate(ctx, line, gate, sunk) {
  if (sunk >= 1) return;
  const [[x0, y0], [x1], , [, top]] = gateOutline(line, gate);
  const floor = y0 + 0.3;
  const drop = sunk * (top - floor);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0 - 0.2, floor, x1 - x0 + 0.4, top - floor + 0.5);
  ctx.clip();
  const plank = (x1 - x0) / 2;
  for (const i of [0, 1]) {
    const a = x0 + i * plank;
    polygon(ctx, [[a, y0 - drop], [a + plank, y0 - drop], [a + plank, top - drop - 0.25], [a + plank / 2, top - drop + 0.1], [a, top - drop - 0.25]], i ? '#a9734c' : '#bd875a');
    stroke(ctx, INK, 0.05);
  }
  for (let y = floor + 0.7 - drop; y < top - drop - 0.4; y += 1.4) {
    polygon(ctx, [[x0 - 0.04, y], [x1 + 0.04, y], [x1 + 0.04, y + 0.18], [x0 - 0.04, y + 0.18]], '#565064');
    stroke(ctx, INK, 0.03);
  }
  ctx.restore();
}
