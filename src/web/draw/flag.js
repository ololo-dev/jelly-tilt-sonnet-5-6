// The goal: a pole with a pennant that stirs, and hops when it is reached.
import { INK, ellipse, polygon, stroke } from './paint.js';

export function drawFlag(ctx, { x, y }, time, reachedFor) {
  const hop = reachedFor === null ? 0 : Math.abs(Math.sin(reachedFor * 9)) * Math.exp(-reachedFor * 3) * 0.3;
  const top = y + 1.6 + hop;
  ellipse(ctx, x, y + 0.02, 0.28, 0.08, 'rgba(20,28,30,0.35)');
  polygon(ctx, [[x - 0.035, y], [x + 0.035, y], [x + 0.035, top], [x - 0.035, top]], '#c9a06c');
  stroke(ctx, INK, 0.03);
  const wave = (t) => Math.sin(time * 5 - t * 4) * 0.07 * t;
  const cloth = [];
  for (let i = 0; i <= 6; i++) cloth.push([x + (i / 6) * 0.95, top - (i / 6) * 0.24 + wave(i / 6)]);
  for (let i = 6; i >= 0; i--) cloth.push([x + (i / 6) * 0.95, top - 0.6 + (i / 6) * 0.24 + wave(i / 6)]);
  polygon(ctx, cloth, reachedFor === null ? '#ffc53d' : '#ffd86b');
  stroke(ctx, INK, 0.035);
  ellipse(ctx, x + 0.26, top - 0.3 + wave(0.3), 0.1, 0.1, '#e03a68');
  ellipse(ctx, x, top + 0.07, 0.08, 0.08, '#ffc53d');
}
