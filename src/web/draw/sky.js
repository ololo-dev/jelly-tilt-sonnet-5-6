// Everything behind the level: the sky, the sun or moon, clouds and two ranges
// that drift more slowly than the ground. Each region has its own.
import { enterWorld, scaleOf } from '../camera.js';
import { ellipse, polygon, scatter } from './paint.js';

function sky(ctx, camera, view, theme) {
  const reach = Math.hypot(view.width, view.height);
  ctx.translate(view.pivotX, view.pivotY);
  ctx.rotate(camera.tilt);
  const fade = ctx.createLinearGradient(0, -view.height * 0.6, 0, view.height * 0.15);
  [0, 0.65, 1].forEach((at, i) => fade.addColorStop(at, theme.sky[i]));
  ctx.fillStyle = fade;
  ctx.fillRect(-reach, -reach, reach * 2, reach * 2);
}

// The sun, or at night a crescent moon.
function orb(ctx, camera, view, theme) {
  const x = view.width * theme.orb.x;
  const y = view.height * theme.orb.y;
  const r = scaleOf(camera, view) * 0.7;
  const glow = ctx.createRadialGradient(x, y, r * 0.5, x, y, r * 3.5);
  glow.addColorStop(0, `rgba(${theme.glow},0.8)`);
  glow.addColorStop(1, `rgba(${theme.glow},0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(x - r * 4, y - r * 4, r * 8, r * 8);
  ellipse(ctx, x, y, r, r, theme.sun);
  if (theme.backdrop === 'crags') ellipse(ctx, x + r * 0.42, y - r * 0.2, r * 0.82, r * 0.82, theme.sky[0]);
}

function stars(ctx, view, time) {
  const random = scatter(91);
  for (let i = 0; i < 70; i++) {
    const x = (random() - 0.5) * view.width * 1.6;
    const y = (random() * 0.62 - 0.72) * view.height;
    const r = 0.6 + random() * 1.3;
    const twinkle = 0.55 + 0.4 * Math.sin(time * (0.8 + random()) + i);
    ellipse(ctx, x, y, r, r, `rgba(235,240,255,${twinkle.toFixed(2)})`);
  }
}

function cloud(ctx, x, y, size, color) {
  for (const [dx, dy, r] of [[-1.1, 0, 0.6], [-0.3, 0.35, 0.85], [0.6, 0.15, 0.7], [1.25, -0.05, 0.45]]) {
    ellipse(ctx, x + dx * size, y + dy * size, r * size, r * size * 0.7, color);
  }
}

// Whether something at x, a few metres wide at most, shows in the window.
const shows = ([from, to], x) => x > from - 3 && x < to + 3;

function clouds(ctx, time, color, window) {
  const random = scatter(11);
  for (let i = 0; i < 9; i++) {
    const x = ((random() * 60 + time * (0.12 + random() * 0.1)) % 60) - 12;
    const [y, size] = [6.2 + random() * 3.4, 0.45 + random() * 0.55];
    if (shows(window, x)) cloud(ctx, x, y, size, color);
  }
}

// A range of hills as a filled wave.
function ridge(ctx, fill, height, [from, to]) {
  const points = [];
  const start = Math.floor(from * 2) / 2 - 0.5;
  for (let x = start; x <= to + 0.5; x += 0.5) points.push([x, height(x)]);
  polygon(ctx, [...points, [points.at(-1)[0], -30], [start, -30]], fill);
}

function pine(ctx, x, foot, size, theme) {
  for (const [lift, half, height] of [[0.35, 0.75, 1.3], [0.95, 0.58, 1.1], [1.5, 0.4, 0.95]]) {
    polygon(ctx, [[x - size * half, foot + size * lift], [x, foot + size * (lift + height)], [x + size * half, foot + size * lift]], theme.pine[0]);
    polygon(ctx, [[x, foot + size * lift], [x, foot + size * (lift + height)], [x + size * half, foot + size * lift]], theme.pine[1]);
  }
}

function roundTree(ctx, x, foot, size, theme) {
  ellipse(ctx, x, foot + size * 1.45, size * 0.8, size * 0.9, theme.crown[0]);
  ellipse(ctx, x - size * 0.22, foot + size * 1.7, size * 0.5, size * 0.55, theme.crown[1]);
}

function bush(ctx, x, foot, color) {
  for (const [dx, r] of [[-0.3, 0.2], [0, 0.32], [0.33, 0.23]]) ellipse(ctx, x + dx, foot + r * 0.35, r, r * 0.85, color);
}

// Copses and bushes rooted on the middle range.
function trees(ctx, theme, window) {
  const random = scatter(5);
  for (let x = -12; x < 56; x += 2.5 + random() * 4) {
    for (let i = 0; i < 1 + Math.floor(random() * 3); i++) {
      const at = x + i * 0.55;
      const foot = midHeight(at) - 0.2;
      const size = 0.3 + random() * 0.4;
      const shape = random() < 0.5 ? roundTree : pine;
      if (!shows(window, at)) continue;
      polygon(ctx, [[at - 0.07, foot], [at + 0.07, foot], [at + 0.04, foot + size], [at - 0.04, foot + size]], theme.pine[1]);
      shape(ctx, at, foot, size, theme);
    }
    if (shows(window, x)) bush(ctx, x - 0.9, midHeight(x - 0.9) - 0.12, theme.bush);
  }
}

// Little mills on the far range, their sails turning.
function mills(ctx, height, time, window) {
  for (const x of [4, 17.5, 30].filter((at) => shows(window, at))) {
    const foot = height(x) - 0.15;
    polygon(ctx, [[x - 0.3, foot], [x - 0.18, foot + 1.1], [x + 0.18, foot + 1.1], [x + 0.3, foot]], '#e9e0d8');
    polygon(ctx, [[x - 0.27, foot + 1.08], [x, foot + 1.45], [x + 0.27, foot + 1.08]], '#b98a91');
    for (let i = 0; i < 4; i++) {
      const a = time * 0.6 + x + (i * Math.PI) / 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const at = (along, side) => [x + c * along - s * side, foot + 1.12 + s * along + c * side];
      polygon(ctx, [at(0.1, 0), at(0.85, 0), at(0.85, 0.18), at(0.2, 0.14)], '#fdf6ea');
    }
  }
}

// Paper lanterns bobbing over the hollow.
function lanterns(ctx, time) {
  const random = scatter(31);
  for (let i = 0; i < 16; i++) {
    const x = -6 + i * 4.3 + random() * 2;
    const y = 4.6 + random() * 2.6 + Math.sin(time * (0.6 + random() * 0.5) + i) * 0.18;
    ellipse(ctx, x, y, 0.5, 0.55, 'rgba(255,196,110,0.22)');
    ellipse(ctx, x, y, 0.17, 0.22, '#ffcf7a');
    ellipse(ctx, x, y + 0.21, 0.1, 0.04, '#6b4a5c');
    ellipse(ctx, x, y - 0.21, 0.1, 0.04, '#6b4a5c');
  }
}

// Tall pale boles with heaped crowns, for the autumn wood.
function wood(ctx, theme, height, seed, size, window) {
  const random = scatter(seed);
  for (let x = -14; x < 58; x += 1.6 + random() * 2.6) {
    const foot = height(x) - 0.3;
    const tall = size * (1.6 + random() * 1.4);
    const colour = theme.crown[random() < 0.5 ? 0 : 1];
    if (!shows(window, x)) continue;
    polygon(ctx, [[x - 0.13 * size, foot], [x + 0.13 * size, foot], [x + 0.05 * size, foot + tall], [x - 0.05 * size, foot + tall]], theme.pine[0]);
    for (const [dx, dy, r] of [[-0.45, -0.1, 0.55], [0.4, 0, 0.6], [0, 0.4, 0.66]]) ellipse(ctx, x + dx * size, foot + tall + dy * size, r * size, r * size * 0.72, colour);
  }
}

// Sharp peaks, for the night.
function peaks(ctx, fill, height, seed, [from, to]) {
  const random = scatter(seed);
  const points = [];
  for (let x = -30; x <= 75; x += 1.6 + random() * 2) {
    const tip = [x + 0.8 + random() * 0.6, height(x) + 0.5 + random() * 1.5];
    if (shows([from - 2, to + 2], x)) points.push([x, height(x) - 0.5], tip);
  }
  const [left] = points[0];
  const right = points.at(-1)[0] + 1.5;
  polygon(ctx, [[left, -30], ...points, [right, height(right)], [right, -30]], fill);
}

// Stands of rushes and bare bent trees on the near range of the fen.
function rushes(ctx, theme, height, window) {
  const random = scatter(19);
  for (let x = -12; x < 56; x += 1.4 + random() * 2.8) {
    const foot = height(x) - 0.2;
    for (let i = 0; i < 5; i++) {
      const at = x + i * 0.13;
      const tall = 0.35 + random() * 0.7;
      const [lean, head] = [(random() - 0.5) * 0.3, random() < 0.3];
      if (!shows(window, at)) continue;
      polygon(ctx, [[at - 0.035, foot], [at + 0.035, foot], [at + lean, foot + tall]], theme.pine[0]);
      if (head) ellipse(ctx, at, foot + tall * 0.95, 0.05, 0.12, theme.pine[1]);
    }
  }
}

const waveHeight = (base, waves) => (x) => waves.reduce((sum, [a, rate, shift]) => sum + a * Math.sin(x * rate + shift), base);

const farHeight = waveHeight(3.7, [[1.1, 0.23, 0.5], [0.5, 0.61, 2.4]]);
const midHeight = waveHeight(2.6, [[0.9, 0.31, 2.1], [0.35, 0.83, 0.4]]);

// The far and the near range of each kind of country.
const RANGES = {
  downs: {
    far(ctx, theme, time, window) {
      mills(ctx, farHeight, time, window);
      ridge(ctx, theme.far, farHeight, window);
    },
    mid(ctx, theme, window) {
      ridge(ctx, theme.mid, midHeight, window);
      trees(ctx, theme, window);
    },
  },
  forest: {
    far(ctx, theme, time, window) {
      ridge(ctx, theme.far, farHeight, window);
    },
    mid(ctx, theme, window) {
      wood(ctx, { ...theme, pine: theme.crown, crown: [theme.far, theme.mid] }, midHeight, 29, 0.55, window);
      ridge(ctx, theme.mid, midHeight, window);
      wood(ctx, theme, (x) => midHeight(x) - 0.9, 61, 0.8, window);
    },
  },
  crags: {
    far(ctx, theme, time, window) {
      peaks(ctx, theme.far, farHeight, 43, window);
    },
    mid(ctx, theme, window) {
      ridge(ctx, theme.mid, midHeight, window);
      rushes(ctx, theme, midHeight, window);
    },
  },
};

export function drawBackdrop(ctx, camera, view, ratio, time, theme, lit) {
  const range = RANGES[theme.backdrop];
  const reach = Math.hypot(view.width / 2, view.height * 0.6) / scaleOf(camera, view);
  // Switches to a layer's own metres and says which of them are on the screen.
  const layer = (parallax) => {
    enterWorld(ctx, camera, view, ratio, parallax);
    return [camera.x * parallax - reach, camera.x * parallax + reach];
  };
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  sky(ctx, camera, view, theme);
  if (theme.backdrop === 'crags') stars(ctx, view, time);
  orb(ctx, camera, view, theme);
  clouds(ctx, time, theme.cloud, layer(0.12));
  range.far(ctx, theme, time, layer(0.28));
  range.mid(ctx, theme, layer(0.55));
  if (lit) lanterns(ctx, time);
}
