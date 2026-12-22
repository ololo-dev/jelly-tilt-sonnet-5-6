// How the creatures behave. Each kind has a habit (shy creatures flee or hide,
// curious ones watch and follow, busy ones go about their own business) and its
// own answer to the tilt and to a bump. Blobs pass through them: the rules do
// not know they are there.
import { heightAt } from '../../core/level.js';
import { clamp } from '../../core/math.js';

export const KINDS = {
  puffkin: { habit: 'shy', speed: 2.6, tilt: 'cling', bump: 'jump' },
  gawp: { habit: 'curious', speed: 1.3, tilt: 'slide', bump: 'fly' },
  trundle: { habit: 'busy', speed: 0.35, tilt: 'cling', bump: 'jump' },
  nib: { habit: 'shy', speed: 1.6, tilt: 'slide', bump: 'jump', burrows: true },
  hoot: { habit: 'curious', speed: 1, tilt: 'cling', bump: 'fly' },
  rollo: { habit: 'busy', speed: 0.55, tilt: 'slide', bump: 'jump' },
  glim: { habit: 'shy', speed: 2.2, tilt: 'slide', bump: 'fly', flies: 1.1 },
  moth: { habit: 'curious', speed: 1.7, tilt: 'slide', bump: 'fly', flies: 0.9 },
  bogle: { habit: 'busy', speed: 0.7, tilt: 'cling', bump: 'jump', hops: true },
};

const RANGE = 3.5; // metres a creature strays from home

// The stretch of even ground around x that a walker can use.
function beat(geometry, x) {
  const at = heightAt(geometry, x);
  const reach = (way) => {
    let last = at;
    let to = x;
    while (Math.abs(to - x) < RANGE) {
      const next = heightAt(geometry, to + way * 0.25);
      if (next === null || Math.abs(next - last) > 0.3 || next < geometry.lowest) break;
      to += way * 0.25;
      last = next;
    }
    return to;
  };
  return [reach(-1), reach(1)];
}

// `list` is the level's [kind, x] pairs.
export function settle(list, geometry) {
  return list.map(([kind, x], i) => {
    const [min, max] = beat(geometry, x);
    return { kind, x, home: x, min, max, y: heightAt(geometry, x), lift: KINDS[kind].flies ?? 0, rise: 0, vx: 0, face: i % 2 ? -1 : 1, hide: 0, crouch: 0, alarm: 0, look: { x: 0, y: 0 }, age: i * 1.7 };
  });
}

function nearest(c, blobs) {
  let best = null;
  let gap = Infinity;
  for (const blob of blobs) {
    const d = Math.hypot(blob.x - c.x, blob.y - c.y - c.lift) - blob.r;
    if (d < gap) [best, gap] = [blob, d];
  }
  return { blob: best, gap };
}

const towards = (c, x, speed) => (Math.abs(x - c.x) < 0.15 ? 0 : Math.sign(x - c.x) * speed);

const HABITS = {
  // Runs, or goes to ground; creeps home when all is quiet.
  shy(c, kind, { blob, gap }) {
    if (gap < 2.4) c.alarm = 1.4;
    if (c.alarm <= 0) return { vx: towards(c, c.home, kind.speed * 0.3), hide: 0 };
    if (kind.burrows) return { vx: 0, hide: 1 };
    const away = blob && blob.x > c.x ? -1 : 1;
    const cornered = away < 0 ? c.x <= c.min + 0.05 : c.x >= c.max - 0.05;
    return { vx: cornered ? 0 : away * kind.speed, hide: cornered ? 0.6 : 0 };
  },
  // Stares, and tags along at a polite distance.
  curious(c, kind, { blob, gap }) {
    if (!blob || gap > 6) return { vx: towards(c, c.home, kind.speed * 0.4), hide: 0 };
    if (gap < 0.7) return { vx: -Math.sign(blob.x - c.x) * kind.speed, hide: 0 };
    return { vx: gap > 1.5 ? towards(c, blob.x, kind.speed) : 0, hide: 0 };
  },
  // To and fro about its own affairs, whoever is passing.
  busy(c, kind) {
    const [from, to] = [Math.max(c.min, c.home - 1.4), Math.min(c.max, c.home + 1.4)];
    if (c.x >= to) c.face = -1;
    if (c.x <= from) c.face = 1;
    const hop = kind.hops && Math.sin(c.age * 2.6) < 0.2;
    return { vx: hop ? 0 : c.face * kind.speed, hide: 0 };
  },
};

function bumped(c, kind, jolt) {
  c.rise = (kind.bump === 'fly' ? 3.4 : 2.2) + jolt * 1.5;
  c.alarm = 1.4;
}

// Gravity along the ground: some slide, some flatten and hold on.
function leaning(c, kind, tilt, vx) {
  const steep = clamp(Math.abs(tilt) / 0.5236, 0, 1);
  c.crouch = kind.tilt === 'cling' ? steep : 0;
  if (kind.tilt === 'cling') return vx * (1 - steep);
  return vx + (steep > 0.4 ? Math.sin(tilt) * 2.6 : 0);
}

function fall(c, kind, dt) {
  // A flyer hangs on a damped spring at its own height; the others fall.
  if (kind.flies) c.rise += ((kind.flies - c.lift) * 14 - c.rise * 3) * dt;
  else c.rise -= 10 * dt;
  c.lift += c.rise * dt;
  if (c.lift < 0 || (!kind.flies && c.lift === 0)) {
    c.lift = 0;
    c.rise = 0;
  }
}

// `jolt` is the strength of a bump just made, or 0.
export function behave(creatures, geometry, { blobs, tilt, jolt, dt }) {
  for (const c of creatures) {
    const kind = KINDS[c.kind];
    c.age += dt;
    c.alarm = Math.max(0, c.alarm - dt);
    if (jolt) bumped(c, kind, jolt);
    const near = nearest(c, blobs);
    const wish = HABITS[kind.habit](c, kind, near);
    const vx = leaning(c, kind, tilt, wish.vx);
    c.vx += (vx - c.vx) * Math.min(1, dt * 8);
    c.x = clamp(c.x + c.vx * dt, c.min, c.max);
    c.y = heightAt(geometry, c.x);
    c.hide += (wish.hide - c.hide) * Math.min(1, dt * 7);
    fall(c, kind, dt);
    // The busy look only where they are going; the others, at the blob.
    const watch = kind.habit !== 'busy' && near.blob && near.gap < 7 ? near.blob : null;
    c.look = watch ? { x: clamp((watch.x - c.x) / 2, -1, 1), y: clamp((watch.y - c.y - c.lift - 0.3) / 2, -1, 1) } : { x: c.face, y: 0 };
    if (watch) c.face = watch.x >= c.x ? 1 : -1;
    if (kind.habit === 'shy' && Math.abs(c.vx) > 0.2) c.face = Math.sign(c.vx);
  }
}
