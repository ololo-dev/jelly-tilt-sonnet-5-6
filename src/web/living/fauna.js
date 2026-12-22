// The drawing of each creature, in metres with y up, about half a metre tall,
// standing at (0, 0) and facing +x. Thin soft edges: they are not things.
import { ellipse, polygon, stroke } from '../draw/paint.js';

const EDGE = 'rgba(42,34,51,0.55)';

function body(ctx, x, y, rx, ry, fill, angle = 0) {
  ellipse(ctx, x, y, rx, ry, fill, angle);
  stroke(ctx, EDGE, 0.022);
}

// A small eye; `look` is already in the creature's own facing.
function eye(ctx, x, y, r, look, shut) {
  if (shut) {
    ctx.beginPath();
    ctx.moveTo(x - r, y);
    ctx.lineTo(x + r, y);
    stroke(ctx, '#2a2233', 0.022);
    return;
  }
  ellipse(ctx, x, y, r, r, '#fffaf0');
  ellipse(ctx, x + look.x * r * 0.4, y + look.y * r * 0.4, r * 0.62, r * 0.62, '#2a2233');
}

function legs(ctx, spots, height, color, step) {
  spots.forEach((x, i) => {
    ctx.beginPath();
    ctx.moveTo(x, height);
    ctx.lineTo(x + Math.sin(step + i * 2.4) * 0.05, 0);
    stroke(ctx, color, 0.04);
  });
}

const DRAW = {
  // A ball of cream fluff that carries its own pompom on a curled stalk.
  puffkin(ctx, c, { look, blink, run }) {
    const bob = run ? -0.14 : Math.sin(c.age * 2) * 0.03;
    ctx.beginPath();
    ctx.moveTo(0.04, 0.38);
    ctx.bezierCurveTo(0.2, 0.66, -0.06 + bob, 0.72, -0.1 + bob, 0.56);
    stroke(ctx, '#c9b28e', 0.035);
    body(ctx, -0.1 + bob, 0.56, 0.075, 0.075, '#f2b98a');
    for (const x of [-0.07, 0.07]) body(ctx, x, 0.42, 0.045, 0.05, '#e9d9bd');
    legs(ctx, [-0.1, 0.1], 0.14, '#c9b28e', run ? c.age * 16 : 0);
    body(ctx, 0, 0.23, 0.23, 0.18, '#f3e6cc');
    body(ctx, -0.23, 0.26, 0.08, 0.08, '#fffaf0');
    eye(ctx, 0.12, 0.28, 0.045, look, blink);
    ellipse(ctx, 0.22, 0.22, 0.022, 0.018, '#8a6a5a');
  },
  // A teal wader on two stilts, all neck, which turns to see.
  gawp(ctx, c, { look, blink, run }) {
    legs(ctx, [-0.06, 0.07], 0.26, '#d9a441', run ? c.age * 11 : 0);
    body(ctx, -0.02, 0.33, 0.2, 0.13, '#4f9a9a', 0.25);
    polygon(ctx, [[-0.18, 0.34], [-0.38, 0.46], [-0.2, 0.42]], '#3d7f86');
    const head = { x: 0.14 + look.x * 0.07, y: 0.66 + look.y * 0.09 };
    ctx.beginPath();
    ctx.moveTo(0.09, 0.37);
    ctx.quadraticCurveTo(0.23, 0.5, head.x, head.y);
    stroke(ctx, '#4f9a9a', 0.07);
    body(ctx, head.x, head.y, 0.1, 0.09, '#63b0ac');
    polygon(ctx, [[head.x + 0.08, head.y + 0.03], [head.x + 0.23, head.y - 0.02], [head.x + 0.08, head.y - 0.05]], '#f0bb4c');
    eye(ctx, head.x + 0.025, head.y + 0.02, 0.042, look, blink);
  },
  // A loaf on many feet, carrying its own leaf for a roof.
  trundle(ctx, c, { look, blink }) {
    legs(ctx, [-0.18, -0.06, 0.06, 0.18], 0.1, '#7a5a78', c.age * 5);
    body(ctx, 0, 0.17, 0.27, 0.13, '#b89ac0');
    body(ctx, -0.04, 0.33, 0.27, 0.09, '#79a84a', 0.1);
    ctx.beginPath();
    ctx.moveTo(-0.28, 0.3);
    ctx.lineTo(0.2, 0.36);
    stroke(ctx, '#5b8338', 0.018);
    eye(ctx, 0.19, 0.19, 0.04, look, blink);
    eye(ctx, 0.27, 0.18, 0.034, look, blink);
  },
  // A velvet burrower with a pink nose and a leaf for a tail.
  nib(ctx, c, { look, blink, run }) {
    body(ctx, -0.27, 0.25, 0.11, 0.05, '#c98a3c', -0.7 + Math.sin(c.age * 4) * 0.2);
    legs(ctx, [-0.1, 0.1], 0.08, '#e8b0a0', run ? c.age * 14 : 0);
    body(ctx, -0.02, 0.17, 0.2, 0.15, '#5a4150');
    body(ctx, 0.17, 0.15, 0.11, 0.08, '#6c5060', -0.2);
    ellipse(ctx, 0.29, 0.14, 0.035, 0.03, '#f4a0a8');
    body(ctx, 0.04, 0.3, 0.055, 0.06, '#8d6b78');
    eye(ctx, 0.15, 0.21, 0.035, look, blink);
  },
  // A round night-watcher with two great eyes and a third, small one.
  hoot(ctx, c, { look, blink, air }) {
    legs(ctx, [-0.07, 0.07], 0.08, '#e0a03c', 0);
    for (const side of [-1, 1]) {
      polygon(ctx, [[side * 0.08, 0.46], [side * 0.19, 0.6], [side * 0.18, 0.4]], '#7b4a3a');
      body(ctx, side * (air ? 0.3 : 0.19), air ? 0.3 : 0.24, 0.07, 0.16, '#7b4a3a', side * (air ? 1.1 + Math.sin(c.age * 22) * 0.5 : 0.2));
    }
    body(ctx, 0, 0.29, 0.21, 0.23, '#a86b4c');
    ellipse(ctx, 0, 0.21, 0.13, 0.12, '#e8c394');
    for (const x of [-0.085, 0.095]) eye(ctx, x, 0.37, 0.075, look, blink);
    eye(ctx, 0.005, 0.475, 0.035, look, blink);
    polygon(ctx, [[-0.02, 0.31], [0.04, 0.31], [0.01, 0.24]], '#f0bb4c');
  },
  // A green-backed beetle who has a seed to roll somewhere.
  rollo(ctx, c, { look, blink }) {
    const turn = c.x * 6;
    body(ctx, 0.3, 0.14, 0.13, 0.13, '#a5763f');
    for (let i = 0; i < 3; i++) ellipse(ctx, 0.3 + Math.cos(i * 2.1 - turn) * 0.07, 0.14 + Math.sin(i * 2.1 - turn) * 0.07, 0.018, 0.018, '#6b4426');
    legs(ctx, [-0.2, -0.08, 0.05], 0.12, '#33262f', c.age * 9);
    body(ctx, -0.09, 0.19, 0.17, 0.12, '#4f8c6a', 0.2);
    ellipse(ctx, -0.13, 0.24, 0.07, 0.03, 'rgba(220,255,230,0.55)', 0.3);
    body(ctx, 0.09, 0.22, 0.075, 0.07, '#3b5f50');
    eye(ctx, 0.11, 0.24, 0.032, look, blink);
  },
  // A family of glims: little lamps with eyes and trailing wisps.
  glim(ctx, c, { look, blink, hide }) {
    for (let i = 0; i < 6; i++) {
      const spread = 0.16 + hide * 0.5 + c.alarm * 0.35;
      const x = Math.sin(c.age * (1.3 + i * 0.21) + i * 2) * spread;
      const y = Math.cos(c.age * (1.1 + i * 0.17) + i) * spread * 0.7;
      ellipse(ctx, x, y, 0.085, 0.085, 'rgba(255,240,150,0.18)');
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x - 0.06, y - 0.08 + Math.sin(c.age * 6 + i) * 0.03, x - 0.1, y - 0.05);
      stroke(ctx, 'rgba(255,240,150,0.7)', 0.016);
      ellipse(ctx, x, y, 0.045, 0.04, '#fff6b0');
      for (const dx of [0.004, 0.028]) ellipse(ctx, x + dx, y + 0.008 + look.y * 0.008, 0.008, blink ? 0.002 : 0.012, '#2a2233');
    }
  },
  // A pale moth with round spotted wings.
  moth(ctx, c, { look, blink }) {
    const beat = 0.5 + Math.abs(Math.sin(c.age * 9)) * 0.5;
    for (const side of [-1, 1]) {
      body(ctx, side * 0.17 * beat, 0.06, 0.16 * beat, 0.14, '#cdd6f6', side * 0.5);
      body(ctx, side * 0.12 * beat, -0.1, 0.1 * beat, 0.09, '#aab6e8', -side * 0.4);
      ellipse(ctx, side * 0.19 * beat, 0.08, 0.035 * beat, 0.035, '#8c7bd0');
    }
    body(ctx, 0, 0, 0.055, 0.14, '#efeaff');
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 0.02, 0.13);
      ctx.quadraticCurveTo(side * 0.06, 0.24, side * 0.13, 0.23);
      stroke(ctx, '#cdd6f6', 0.018);
      eye(ctx, side * 0.035, 0.08, 0.03, look, blink);
    }
  },
  // A squat marsh bogle with a ragged sail, that croaks to itself.
  bogle(ctx, c, { look, blink, run }) {
    const hop = run ? Math.max(0, Math.sin(c.age * 2.6)) * 0.14 : 0;
    const croak = Math.max(0, Math.sin(c.age * 1.3) - 0.7) * 0.25;
    ctx.translate(0, hop);
    polygon(ctx, [[-0.2, 0.22], [-0.24, 0.48], [-0.13, 0.36], [-0.07, 0.52], [0, 0.3]], '#e0a0b8');
    stroke(ctx, EDGE, 0.022);
    for (const x of [-0.19, 0.19]) body(ctx, x, 0.06, 0.1, 0.06, '#3f7d68');
    body(ctx, 0, 0.17, 0.22, 0.15, '#5aa283');
    ellipse(ctx, 0.08, 0.12, 0.1 + croak, 0.07 + croak, '#cfeab0');
    for (const x of [-0.03, 0.15]) {
      body(ctx, x, 0.32, 0.07, 0.07, '#5aa283');
      eye(ctx, x + 0.01, 0.33, 0.045, look, blink);
    }
  },
};

const SIZE = 1.6; // the drawings above are made small

export function drawCreature(ctx, c, flies) {
  const sunk = flies ? 0 : c.hide * 0.34 * SIZE;
  ctx.save();
  // Shadow, or the little heap of earth of one gone to ground.
  if (!flies) ellipse(ctx, c.x, c.y - 0.01, (0.24 - Math.min(0.12, c.lift * 0.1)) * SIZE, 0.05, 'rgba(16,20,30,0.28)');
  ctx.beginPath();
  ctx.rect(c.x - 1.5, c.y - 0.02, 3, 4);
  if (!flies) ctx.clip();
  ctx.translate(c.x, c.y + c.lift - sunk);
  ctx.scale(c.face * SIZE * (1 + c.crouch * 0.18), SIZE * (1 - c.crouch * 0.28 - (flies ? 0 : c.hide * 0.2)));
  const look = { x: c.look.x * c.face, y: c.look.y };
  DRAW[c.kind](ctx, c, { look, blink: c.age % 3.1 < 0.12, run: Math.abs(c.vx) > 0.2, air: c.lift > 0.1, hide: c.hide });
  ctx.restore();
}
