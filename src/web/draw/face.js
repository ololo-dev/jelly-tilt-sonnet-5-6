// A jelly's face, drawn upright over it, and what it shows.
import { INK, ellipse, stroke } from './paint.js';

// The face of something that has just happened to a blob.
const FRESH = { born: 'startled', joined: 'glad', ate: 'chomp', landed: 'splat' };
// Not every single feels the same about flying.
const FLYING = ['whee', 'yelp', 'joy'];

// Waiting: first a look about, then a yawn, then a doze, each in its own time.
function waiting(idle, time, id) {
  const patience = (id * 1.7) % 4;
  if (idle > 8 + patience) return 'doze';
  if (idle > 5 + patience && (time + id) % 4 < 1.1) return 'yawn';
  return null;
}

// Which face fits what is happening to one blob.
export function moodOf({ charge, airborne, speed, wince, feeling, squeezed, gathering, craving, idle, time, id = 0 }) {
  if (charge > 0) return 'brace';
  if (wince > 0) return 'wince';
  if (feeling) return FRESH[feeling];
  if (squeezed) return 'strain';
  if (craving) return 'yum';
  if (gathering) return 'hug';
  if (airborne > 0.15) return FLYING[id % FLYING.length];
  const rest = waiting(idle, time, id);
  if (rest) return rest;
  if ((time + id * 0.7) % 3.6 < 0.13) return 'blink';
  return speed > 3.5 ? 'keen' : 'calm';
}

const FACES = {
  brace: ['firm', 'flat'],
  wince: ['crossed', 'wavy'],
  splat: ['crossed', 'flat'],
  startled: ['wide', 'small'],
  glad: ['arcs', 'grin'],
  chomp: ['arcs', 'chew'],
  strain: ['crossed', 'teeth'],
  yum: ['wide', 'gape'],
  hug: ['arcs', 'o'],
  whee: ['wide', 'o'],
  yelp: ['wide', 'wavy'],
  joy: ['arcs', 'grin'],
  yawn: ['shut', 'gape'],
  doze: ['shut', 'small'],
  blink: ['shut', 'smile'],
  keen: ['open', 'grin'],
  calm: ['open', 'smile'],
};

function line(ctx, u, points) {
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x * u, y * u);
  stroke(ctx, INK, u * 0.075);
}

function openEye(ctx, u, x, look, size) {
  ellipse(ctx, x * u, -0.12 * u, 0.17 * u * size, 0.21 * u * size, '#fffaf0');
  stroke(ctx, INK, u * 0.05);
  const px = (x + look.x * 0.06) * u;
  const py = (-0.12 + look.y * 0.07) * u;
  ellipse(ctx, px, py, 0.095 * u, 0.115 * u, INK);
  ellipse(ctx, px - 0.03 * u, py - 0.045 * u, 0.035 * u, 0.035 * u, '#ffffff');
}

const eyeShapes = {
  open: (ctx, u, x, look) => openEye(ctx, u, x, look, 1),
  wide: (ctx, u, x, look) => openEye(ctx, u, x, look, 1.18),
  firm: (ctx, u, x, look) => {
    openEye(ctx, u, x, look, 0.9);
    line(ctx, u, [[x - 0.2 * Math.sign(x), -0.33], [x + 0.14 * Math.sign(x), -0.46]]);
  },
  shut: (ctx, u, x) => line(ctx, u, [[x - 0.14, -0.11], [x, -0.07], [x + 0.14, -0.11]]),
  arcs: (ctx, u, x) => line(ctx, u, [[x - 0.14, -0.08], [x, -0.23], [x + 0.14, -0.08]]),
  crossed: (ctx, u, x) => {
    const s = Math.sign(x);
    line(ctx, u, [[x + 0.13 * s, -0.24], [x - 0.09 * s, -0.13], [x + 0.13 * s, -0.02]]);
  },
};

function openMouth(ctx, u, rx, ry) {
  ellipse(ctx, 0, 0.27 * u, rx * u, ry * u, '#5b1730');
  stroke(ctx, INK, u * 0.05);
}

const mouthShapes = {
  o: (ctx, u) => openMouth(ctx, u, 0.1, 0.13),
  gape: (ctx, u) => openMouth(ctx, u, 0.19, 0.18),
  grin: (ctx, u) => {
    ctx.beginPath();
    ctx.moveTo(-0.2 * u, 0.17 * u);
    ctx.quadraticCurveTo(0, 0.48 * u, 0.2 * u, 0.17 * u);
    ctx.closePath();
    ctx.fillStyle = '#5b1730';
    ctx.fill();
    stroke(ctx, INK, u * 0.055);
  },
  wavy: (ctx, u) => line(ctx, u, [[-0.18, 0.24], [-0.06, 0.19], [0.06, 0.27], [0.18, 0.21]]),
  flat: (ctx, u) => line(ctx, u, [[-0.14, 0.23], [0.14, 0.23]]),
  chew: (ctx, u, time) => openMouth(ctx, u, 0.13, 0.03 + 0.09 * Math.abs(Math.sin(time * 14))),
  teeth: (ctx, u) => {
    openMouth(ctx, u, 0.18, 0.08);
    line(ctx, u, [[-0.14, 0.27], [0.14, 0.27]]);
  },
  smile: (ctx, u) => curve(ctx, u, 0.16),
  small: (ctx, u) => curve(ctx, u, 0.08),
};

function curve(ctx, u, w) {
  ctx.beginPath();
  ctx.moveTo(-w * u, 0.2 * u);
  ctx.quadraticCurveTo(0, (0.2 + w) * u, w * u, 0.2 * u);
  stroke(ctx, INK, u * 0.065);
}

// Little signs beside the face: sleep, and effort.
const SIGNS = {
  doze(ctx, u, time) {
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    for (let i = 0; i < 2; i++) {
      const rise = (time * 0.5 + i * 0.5) % 1;
      ctx.font = `800 ${u * (0.2 + rise * 0.22)}px ui-rounded, system-ui, sans-serif`;
      ctx.fillText('z', u * (0.55 + rise * 0.4), -u * (0.5 + rise * 0.7));
    }
  },
  strain(ctx, u) {
    ellipse(ctx, 0.62 * u, -0.28 * u, 0.09 * u, 0.13 * u, '#bfe8ff');
    stroke(ctx, INK, u * 0.04);
  },
};

// ctx is at the face centre; u sets its size in pixels.
export function drawFace(ctx, u, mood, look, time = 0) {
  const [eyes, mouth] = FACES[mood];
  for (const x of [-0.3, 0.3]) eyeShapes[eyes](ctx, u, x, look);
  for (const x of [-0.56, 0.56]) ellipse(ctx, x * u, 0.14 * u, 0.13 * u, 0.075 * u, 'rgba(255,150,120,0.55)');
  mouthShapes[mouth](ctx, u, time);
  SIGNS[mood]?.(ctx, u, time);
}
