// Small helpers shared by the drawings.
export const INK = '#2a2233';

// Repeatable scatter: the same numbers every frame, so nothing flickers.
export function scatter(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a * 1664525 + 1013904223) >>> 0;
    return a / 4294967296;
  };
}

export function ellipse(ctx, x, y, rx, ry, fill, angle = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

export function polygon(ctx, points, fill) {
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
}

export function stroke(ctx, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

// A line that wavers a little, like one drawn by hand.
export function wobbly(path, [ax, ay], [bx, by], random, amount = 0.035) {
  const pieces = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 0.45));
  path.moveTo(ax, ay);
  for (let i = 1; i <= pieces; i++) {
    const t = i / pieces;
    const jitter = i === pieces ? 0 : amount;
    path.lineTo(ax + (bx - ax) * t + (random() - 0.5) * jitter, ay + (by - ay) * t + (random() - 0.5) * jitter * 2);
  }
}

// A smooth closed curve through the points (Catmull-Rom).
export function closedCurve(ctx, xs, ys) {
  const n = xs.length;
  ctx.beginPath();
  ctx.moveTo(xs[0], ys[0]);
  for (let i = 0; i < n; i++) {
    const a = (i + n - 1) % n;
    const b = (i + 1) % n;
    const c = (i + 2) % n;
    ctx.bezierCurveTo(
      xs[i] + (xs[b] - xs[a]) / 6, ys[i] + (ys[b] - ys[a]) / 6,
      xs[b] - (xs[c] - xs[i]) / 6, ys[b] - (ys[c] - ys[i]) / 6,
      xs[b], ys[b],
    );
  }
  ctx.closePath();
}

// Text in the world, where y points up: `size` is its height in metres.
export function label(ctx, text, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, -size / 100);
  ctx.font = '800 100px ui-rounded, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, 0, 0);
  ctx.restore();
}
