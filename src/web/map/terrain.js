// The world on the map: a sea, an island that grows along the path, each stretch
// in the colours of its region, the path itself, the regions' names, and cloud
// over what is not reached. Painted once each time the map is opened.
import { INK, ellipse, polygon, scatter, stroke } from '../draw/paint.js';
import { themeOf } from '../living/regions.js';
import { drawLandmark } from './landmarks.js';
import { leg } from './layout.js';

const SAND = '#f4dfa8';
const DIMMED = '#c9c3cf'; // the shore of what is not reached

// A colour part way to grey: still its region's, but plainly not yet reached.
function greyed(colour) {
  const mixed = [1, 3, 5].map((at) => Math.round(parseInt(colour.slice(at, at + 2), 16) * 0.45 + [0x9c, 0x9a, 0xaa][(at - 1) / 2] * 0.55));
  return `#${mixed.map((part) => part.toString(16).padStart(2, '0')).join('')}`;
}

function ground(level, closed) {
  const theme = themeOf(level);
  const tint = closed ? greyed : (colour) => colour;
  return { closed, theme, name: theme.name, mid: tint(theme.mid), far: tint(theme.far), tree: theme.crown.map(tint), pine: theme.pine.map(tint) };
}

function sea(ctx, { width, height }) {
  const fade = ctx.createLinearGradient(0, 0, 0, height);
  fade.addColorStop(0, '#35507e');
  fade.addColorStop(1, '#4f93ae');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, width, height);
  const random = scatter(23);
  for (let i = 0; i < (width * height) / 9000; i++) {
    const x = random() * width;
    const y = random() * height;
    ctx.beginPath();
    ctx.arc(x, y, 6, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.arc(x + 9.7, y, 6, 0.2 * Math.PI, 0.8 * Math.PI);
    stroke(ctx, 'rgba(220,240,245,0.28)', 2);
  }
}

// The circles whose union is the island: along the path, under every place and landmark.
function coast(places) {
  const random = scatter(7);
  const circles = [];
  places.forEach(({ x, y, mark }, i) => {
    circles.push({ x, y: y + 12, r: 84, of: i }, { x: mark.x, y: mark.y + 8, r: 66, of: i });
    // A neck of land, so the landmark stands on the same shore.
    for (const t of [0.3, 0.55, 0.75]) circles.push({ x: x + (mark.x - x) * t, y: y + 10 + (mark.y - y) * t, r: 54, of: i });
    if (i + 1 === places.length) return;
    leg(places, i, 12).forEach((point, k) => circles.push({ ...point, r: 40 + random() * 22, of: k < 6 ? i : i + 1 }));
  });
  return circles;
}

function island(ctx, circles, grounds) {
  const layer = (grow, dy, colour) => {
    for (const c of circles) ellipse(ctx, c.x, c.y + dy, c.r + grow, (c.r + grow) * 0.82, colour(c));
  };
  layer(13, 12, () => 'rgb(24,34,66)');
  layer(12, 0, () => INK);
  layer(9, 0, (c) => (grounds[c.of].closed ? DIMMED : SAND));
  layer(0, 0, (c) => grounds[c.of].far);
  layer(-16, 0, (c) => grounds[c.of].mid);
}

// One tree of a region: round in the downs and the autumn wood, pointed in the fen.
function tree(ctx, x, y, size, { theme, tree: crowns, pine }, turn) {
  ctx.fillStyle = pine[turn];
  ctx.fillRect(x - 1, y - size * 0.6, 2, size * 0.6);
  if (theme.backdrop === 'crags') {
    polygon(ctx, [[x - size * 0.55, y - size * 0.3], [x, y - size * 1.9], [x + size * 0.55, y - size * 0.3]], pine[turn]);
    if (turn) ellipse(ctx, x + size * 0.8, y - size * 0.2, 1.8, 1.8, theme.litter.colors[0]);
    return;
  }
  ellipse(ctx, x, y - size, size * 0.65, size * 0.72, crowns[turn]);
}

// Little trees over the land, never on a place.
function dressing(ctx, circles, grounds, places) {
  const random = scatter(41);
  for (const circle of circles) {
    const x = circle.x + (random() - 0.5) * circle.r * 1.5;
    const y = circle.y + (random() - 0.5) * circle.r;
    const size = 5 + random() * 6;
    if (random() < 0.4 || places.some((p) => Math.hypot(p.x - x, p.y + 24 - y) < 92 || Math.hypot(p.mark.x - x, p.mark.y - y) < 52)) continue;
    tree(ctx, x, y, size, grounds[circle.of], random() < 0.5 ? 0 : 1);
  }
}

// Each region's name, on a ribbon by its first level.
function names(ctx, places, grounds) {
  places.forEach(({ banner: { x, y } }, i) => {
    const { name, closed } = grounds[i];
    if (grounds[i - 1]?.name === name) return;
    ctx.font = '800 13px ui-rounded, system-ui, sans-serif';
    const half = name.length * 4 + 10;
    const at = y;
    polygon(ctx, [[x - half - 7, at - 10], [x + half + 7, at - 10], [x + half, at], [x + half + 7, at + 10], [x - half - 7, at + 10], [x - half, at]], closed ? DIMMED : '#fff7e8');
    stroke(ctx, INK, 2);
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, x, at + 1);
  });
}

// Stepping stones where the journey has been, a faint trail where it has not.
function path(ctx, places, grounds) {
  for (let i = 0; i + 1 < places.length; i++) {
    const walked = !grounds[i + 1].closed;
    const long = Math.hypot(places[i + 1].x - places[i].x, places[i + 1].y - places[i].y);
    for (const { x, y } of leg(places, i, Math.max(4, Math.round(long / (walked ? 19 : 15))))) {
      if (walked) {
        ellipse(ctx, x, y, 7, 5.5, '#fff1cc');
        stroke(ctx, INK, 2);
      } else {
        ellipse(ctx, x, y, 3, 2.5, 'rgba(255,255,255,0.6)');
      }
    }
  }
}

function cloud(ctx, x, y, size, alpha) {
  for (const [dx, dy, r] of [[-1.2, 0.1, 0.6], [-0.4, -0.25, 0.85], [0.55, -0.1, 0.75], [1.25, 0.15, 0.5], [0.1, 0.2, 0.8]]) {
    ellipse(ctx, x + dx * size, y + dy * size, r * size, r * size * 0.7, `rgba(236,234,246,${alpha})`);
  }
}

// `levels` with, for each, whether it is still closed.
export function drawTerrain(ctx, plan, levels, closed) {
  const { places } = plan;
  const grounds = levels.map((level, i) => ground(level, closed[i]));
  const circles = coast(places);
  sea(ctx, plan);
  island(ctx, circles, grounds);
  dressing(ctx, circles, grounds, places);
  path(ctx, places, grounds);
  places.forEach(({ mark }, i) => {
    ctx.save();
    ctx.translate(mark.x, mark.y);
    ctx.globalAlpha = closed[i] ? 0.55 : 1;
    drawLandmark(ctx, levels[i].landmark, grounds[i]);
    ctx.restore();
    if (closed[i]) {
      cloud(ctx, mark.x - 34, mark.y + 4, 24, 0.7);
      cloud(ctx, mark.x + 40, mark.y - 14, 18, 0.6);
    }
  });
  names(ctx, places, grounds);
}
