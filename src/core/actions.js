// What changes the blobs themselves: eating, splitting and gathering.
import { reaches, touching } from './crowd.js';
import { isSolid, nearestSurface } from './level.js';
import { length } from './math.js';
import { centre, createBlob, radiusOf, resize, velocity } from './softbody.js';

const BERRY_RADIUS = 0.2;

const WAYS = [[0, 1], [0.7071, 0.7071], [-0.7071, 0.7071], [1, 0], [-1, 0], [0.7071, -0.7071], [-0.7071, -0.7071], [0, -1]];

// Room for a circle of radius r: clear of solids and of the circles in `taken`.
function isFree(geometry, x, y, r, taken) {
  if (isSolid(geometry, x, y) || nearestSurface(geometry, x, y).d < r * 0.85) return false;
  return taken.every((t) => length(t.x - x, t.y - y) >= r + t.r + 0.1);
}

// The free spot nearest to (cx, cy), not on the far side of a solid.
export function findRoom(geometry, cx, cy, r, taken = [], reach = 6) {
  for (let d = 0; d <= reach; d += 0.2) {
    for (const [ux, uy] of d === 0 ? [[0, 0]] : WAYS) {
      const x = cx + ux * d;
      const y = cy + uy * d;
      if (isFree(geometry, x, y, r, taken) && !isSolid(geometry, cx + (ux * d) / 2, cy + (uy * d) / 2)) return { x, y };
    }
  }
  return null;
}

const circleOf = (blob) => ({ ...centre(blob), r: blob.radius });

// Every blob bursts into as many singles as its size.
export function split(world) {
  const whole = world.blobs.filter((blob) => blob.size === 1);
  const bursting = world.blobs.filter((blob) => blob.size > 1);
  const taken = whole.map(circleOf);
  const singles = [];
  for (const blob of bursting) {
    const c = centre(blob);
    const v = velocity(blob);
    for (let i = 0; i < blob.size; i++) {
      const spot = findRoom(world.geometry, c.x, c.y, radiusOf(1), taken) ?? c;
      taken.push({ ...spot, r: radiusOf(1) });
      const single = createBlob(spot.x, spot.y, 1, { vx: v.x + (spot.x - c.x) * 1.6, vy: v.y + (spot.y - c.y) * 1.6 });
      singles.push(Object.assign(single, { id: world.nextId++, airborne: blob.airborne }));
    }
    world.events.push({ type: 'split', ...c, size: blob.size });
  }
  world.blobs = [...whole, ...singles];
}

function joined(world, a, b) {
  const size = a.size + b.size;
  const mix = (p, q) => ({ x: (p.x * a.size + q.x * b.size) / size, y: (p.y * a.size + q.y * b.size) / size });
  const c = mix(centre(a), centre(b));
  const v = mix(velocity(a), velocity(b));
  // No room for the bigger body (under a low roof, say): they stay apart.
  const spot = findRoom(world.geometry, c.x, c.y, radiusOf(size) * 0.85, [], 1.2);
  if (!spot) return null;
  const blob = createBlob(spot.x, spot.y, size, { vx: v.x, vy: v.y, radius: Math.max(a.radius, b.radius) });
  return Object.assign(blob, { id: world.nextId++, airborne: Math.min(a.airborne, b.airborne) });
}

function joinOnce(world) {
  const { blobs } = world;
  for (let i = 0; i < blobs.length; i++) {
    for (let j = i + 1; j < blobs.length; j++) {
      if (!touching(blobs[i], blobs[j])) continue;
      const one = joined(world, blobs[i], blobs[j]);
      if (!one) continue;
      world.blobs = [...blobs.filter((_, k) => k !== i && k !== j), one];
      world.events.push({ type: 'gather', ...centre(one), size: one.size });
      return true;
    }
  }
  return false;
}

// Blobs that touch become one, their sizes added.
export function gather(world) {
  while (joinOnce(world));
}

export function eat(world) {
  for (const berry of world.berries) {
    if (berry.eaten) continue;
    const eater = world.blobs.find((blob) => reaches(blob, berry.x, berry.y, BERRY_RADIUS));
    if (!eater) continue;
    berry.eaten = true;
    world.eaten++;
    resize(eater, eater.size + 1);
    world.events.push({ type: 'eat', x: berry.x, y: berry.y, id: eater.id, size: eater.size });
  }
}
