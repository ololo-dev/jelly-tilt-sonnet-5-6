// What grows: placed from the level by a rule, the same on every visit, and
// swung by gravity, breeze, bumps and whatever rolls through. Scenery only:
// the rules never hear of it.
import { heightAt } from '../../core/level.js';
import { clamp } from '../../core/math.js';
import { scatter } from '../draw/paint.js';
import { themeOf } from './regions.js';

const LEAN = 1.5; // radians of droop for a radian of tilt
const STIFF = 55;
const DAMP = 4.5;
const FURTHEST = 1.35; // radians: a stem never lies flat

// Stretches of x where nothing may grow, so that scenery is never taken for a thing.
export function clearings(level) {
  const around = (x, half) => [x - half, x + half];
  const spots = (level.things ?? []).map((thing) =>
    thing.kind === 'ferry' ? [Math.min(thing.from[0], thing.to[0]) - 0.6, Math.max(thing.from[0], thing.to[0]) + thing.width + 0.6] : [thing.x - 0.7, thing.x + thing.width + 0.7],
  );
  return [
    ...spots,
    ...(level.pits ?? []).map(([from, to]) => [from - 0.2, to + 0.2]),
    ...(level.gates ?? []).map((gate) => [Math.min(gate.plate[0], gate.x) - 0.3, Math.max(gate.plate[1], gate.x + gate.width) + 0.3]),
    ...level.berries.map((berry) => around(Array.isArray(berry) ? berry[0] : berry, 0.4)),
    around(level.flag, 0.6),
  ];
}

export const isClear = (zones, x, margin = 0) => zones.every(([from, to]) => x < from - margin || x > to + margin);

// One of `choices` [name, weight], by a number from 0 to 1.
function pick(choices, at) {
  let left = at * choices.reduce((sum, [, weight]) => sum + weight, 0);
  return (choices.find(([, weight]) => (left -= weight) < 0) ?? choices[0])[0];
}

const plant = (kind, x, y, height, random) => ({ kind, x, y, height, hue: random(), angle: 0, spin: 0 });

// Ground plants along the line, and vines hanging under rock and over lips.
export function grow(level, geometry) {
  const { line, minX, maxX } = geometry;
  const random = scatter(level.id * 977 + 13);
  const { plants: choices } = themeOf(level);
  const zones = clearings(level);
  const plants = [];
  for (let x = minX + 0.4; x < maxX - 0.4; x += 0.22 + random() * 0.55) {
    const y = heightAt(geometry, x);
    const steep = Math.abs(heightAt(geometry, x + 0.05) - heightAt(geometry, x - 0.05)) > 0.15;
    const kind = pick(choices, random());
    const height = (kind === 'grass' ? 0.24 : 0.48) + random() * (kind === 'grass' ? 0.18 : 0.32);
    if (!steep && isClear(zones, x)) plants.push(plant(kind, x, y, height, random));
  }
  return [...plants, ...vines(level, line, random)];
}

function vines(level, line, random) {
  const hung = [];
  const hang = (x, y, longest) => hung.push(plant('vine', x, y, 0.25 + random() * longest, random));
  // Under each rock's lowest edge.
  for (const rock of level.blocks ?? []) {
    const low = Math.min(...rock.map(([, y]) => y));
    const under = rock.filter(([, y]) => y === low).map(([x]) => x);
    for (let x = Math.min(...under) + 0.3; x < Math.max(...under) - 0.2; x += 0.45 + random() * 0.6) hang(x, low, 0.2);
  }
  // Over the lip of every drop inside the level.
  for (let i = 1; i < line.length; i++) {
    const [[ax, ay], [bx, by]] = [line[i - 1], line[i]];
    const drop = Math.abs(by - ay);
    if (ax !== bx || drop > 4 || drop < 0.8) continue;
    const out = by > ay ? -0.06 : 0.06; // away from the solid side
    for (const down of [0.12, 0.45]) hang(ax + out, Math.max(ay, by) - down, Math.min(0.5, drop - down - 0.3));
  }
  return hung;
}

// Where a plant would rest: leaning with the pull, and stirred by the breeze.
function rest(p, tilt, time) {
  return clamp(tilt * LEAN + Math.sin(time * 1.7 + p.x * 0.9) * 0.06, -FURTHEST, FURTHEST);
}

// A blob in the stem's way pushes it aside, and gives it its own speed.
function brush(p, blob, dt) {
  const near = blob.r + 0.18;
  const dx = p.x - blob.x;
  const low = blob.y - blob.r;
  const tip = p.kind === 'vine' ? p.y - p.height : p.y + p.height;
  if (Math.abs(dx) > near || low > Math.max(p.y, tip) + 0.05 || blob.y + blob.r < Math.min(p.y, tip)) return;
  const away = (dx >= 0 ? 1 : -1) * (1 - Math.abs(dx) / near);
  p.spin += (away * 70 + blob.vx * 9) * dt;
}

// `jolt` is the strength of a bump just made, or 0. Angles: positive leans to +x.
export function sway(plants, { tilt, blobs, jolt, time, dt }) {
  plants.forEach((p, i) => {
    for (const blob of blobs) brush(p, blob, dt);
    if (jolt) p.spin += (i % 2 ? 1 : -1) * (3 + jolt * 5 + p.hue * 2);
    p.spin += (STIFF * (rest(p, tilt, time) - p.angle) - DAMP * p.spin) * dt;
    p.angle = clamp(p.angle + p.spin * dt, -FURTHEST, FURTHEST);
  });
}
