// A level's solids: the ground line (with its pits), blocks of rock and the
// gates still shut. Every face knows which way the open air is.
import { clamp, length } from './math.js';
import { inPolygon, signedArea } from './polygon.js';

const PIT_DEPTH = 40; // far below the point where a falling blob is lost

function face([ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const len = length(dx, dy);
  return { ax, ay, dx, dy, len2: len * len, nx: -dy / len, ny: dx / len };
}

const faces = (points) => points.slice(1).map((b, i) => face(points[i], b));

// Corners that stick out into the air can poke between two points of a blob.
function corners(segments, closed) {
  const found = [];
  for (let i = closed ? 0 : 1; i < segments.length; i++) {
    const before = segments.at(i - 1);
    const after = segments[i];
    if (before.dx * after.dy - before.dy * after.dx < 0) found.push({ x: after.ax, y: after.ay });
  }
  return found;
}

const lineHeight = (points, x) => {
  const i = points.findIndex(([px]) => px > x);
  const [[ax, ay], [bx, by]] = [points[i - 1], points[i]];
  return ay + ((by - ay) * (x - ax)) / (bx - ax);
};

// The ground line with each pit cut down into it.
export function cutPits(ground, pits = []) {
  const bottom = Math.min(...ground.map(([, y]) => y)) - PIT_DEPTH;
  return pits.reduce(
    (points, [from, to]) => [
      ...points.filter(([x]) => x < from),
      [from, lineHeight(points, from)],
      [from, bottom],
      [to, bottom],
      [to, lineHeight(points, to)],
      ...points.filter(([x]) => x > to),
    ],
    ground,
  );
}

// A closed rock, wound so that the air is on the outside of every face.
function block(points) {
  const ordered = signedArea(points.map((p) => p[0]), points.map((p) => p[1])) > 0 ? points.toReversed() : points;
  const segments = faces([...ordered, ordered[0]]);
  return { xs: ordered.map((p) => p[0]), ys: ordered.map((p) => p[1]), segments };
}

// The outline of a gate standing on the ground line.
export function gateOutline(line, { x, width, height }) {
  const floor = lineHeight(line, x);
  return [[x, floor - 0.3], [x + width, floor - 0.3], [x + width, floor + height], [x, floor + height]];
}

export function buildGeometry({ ground, pits, blocks = [], gates = [] }, opened = new Set()) {
  const line = cutPits(ground, pits);
  const lineFaces = faces(line);
  const shut = gates.filter((gate, i) => !opened.has(i)).map((gate) => gateOutline(line, gate));
  const rocks = [...blocks, ...shut].map(block);
  const rockFaces = rocks.flatMap((rock) => rock.segments);
  return {
    line,
    rocks,
    ground: lineFaces,
    rockFaces,
    segments: [...lineFaces, ...rockFaces],
    corners: [...corners(lineFaces, false), ...rocks.flatMap((rock) => corners(rock.segments, true))],
    minX: ground[0][0],
    maxX: ground.at(-1)[0],
    lowest: Math.min(...ground.map(([, y]) => y)),
  };
}

// Height of the ground line at x (walls excluded).
export function heightAt({ segments }, x) {
  const s = segments.find((g) => g.dx > 0 && x >= g.ax && x < g.ax + g.dx);
  return s ? s.ay + (s.dy * (x - s.ax)) / s.dx : null;
}

export function isSolid(geometry, x, y) {
  if (x < geometry.minX || x > geometry.maxX) return true;
  const h = heightAt(geometry, x);
  return (h !== null && y < h) || geometry.rocks.some((rock) => inPolygon(rock.xs, rock.ys, x, y));
}

// The closest point of any face to (x, y), how far it is and the way out from there.
export function nearestSurface({ segments }, x, y) {
  let best = null;
  let bestD2 = Infinity;
  for (const s of segments) {
    const t = clamp(((x - s.ax) * s.dx + (y - s.ay) * s.dy) / s.len2, 0, 1);
    const px = s.ax + s.dx * t;
    const py = s.ay + s.dy * t;
    const d2 = (px - x) * (px - x) + (py - y) * (py - y);
    if (d2 < bestD2) {
      bestD2 = d2;
      best = { x: px, y: py, nx: s.nx, ny: s.ny };
    }
  }
  best.d = Math.sqrt(bestD2);
  return best;
}
