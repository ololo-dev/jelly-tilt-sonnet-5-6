// The rules of the world. `step` advances it by exactly DT; nothing else does.
import { eat, gather, split } from './actions.js';
import { collide, newTouch } from './contact.js';
import { collideBlobs } from './crowd.js';
import { buildGeometry, heightAt } from './level.js';
import { clamp, cos, length, sin } from './math.js';
import { KINDS, placeThings } from './things/index.js';
import { centre, createBlob, dampWobble, integrate, push, radiusOf, swell, velocity } from './softbody.js';

export const DT = 1 / 120;
const SUBSTEPS = 8;

export const RULES = {
  gravity: 10,
  maxTilt: (30 * 3.141592653589793) / 180,
  tiltSeconds: 0.5, // level to full tilt, and back
  chargeSeconds: 0.5,
  minCharge: 0.05, // shorter overlaps of the two keys are not a bump
  bumpSpeed: 7,
  squat: 0.16, // how much volume a fully charged blob gives up
  airDrag: 0.42, // 1/s
  rollResistance: 0.3, // m/s², while touching the floor
  deckGrip: 9, // 1/s: how firmly a level deck holds what stands on it
  flagReach: 1,
  flagHeight: 1.6,
  lostBelow: 10, // metres under the lowest ground
  berryHeight: 0.5,
};

export function createWorld(level) {
  const geometry = buildGeometry(level);
  const onGround = (x, up) => ({ x, y: heightAt(geometry, x) + up });
  const start = onGround(level.start, radiusOf(1));
  return {
    level,
    geometry,
    blobs: [Object.assign(createBlob(start.x, start.y), { id: 0 })],
    nextId: 1,
    // A berry is given by its x, half a metre up, or by [x, y].
    berries: level.berries.map((b) => ({ ...(Array.isArray(b) ? { x: b[0], y: b[1] } : onGround(b, RULES.berryHeight)), eaten: false })),
    opened: new Set(),
    things: placeThings(level.things, (x) => heightAt(geometry, x)),
    flag: onGround(level.flag, 0),
    tilt: 0, // radians, positive: right side down
    charge: 0, // seconds both controls have been held
    splitHeld: false,
    steps: 0,
    bumps: 0,
    eaten: 0,
    arrived: 0, // singles home
    lost: 0, // singles gone down a pit
    finished: false,
    finishTime: 0,
    events: [], // what happened in the last step, for sound and effects
  };
}

export const grounded = (blob) => blob.airborne < 0.08;
export const chargeLevel = (world) => world.charge / RULES.chargeSeconds;
export const remaining = (world) => world.blobs.reduce((sum, blob) => sum + blob.size, 0);
export const timeOf = (world) => (world.finished ? world.finishTime : world.steps * DT);

function moveTilt(world, { left, right }) {
  const target = (Number(right) - Number(left)) * RULES.maxTilt;
  const most = (RULES.maxTilt / RULES.tiltSeconds) * DT;
  world.tilt += clamp(target - world.tilt, -most, most);
}

function throwBlobs(world) {
  const speed = RULES.bumpSpeed * chargeLevel(world);
  const standing = world.blobs.filter(grounded);
  for (const blob of standing) {
    push(blob, 0, speed - velocity(blob).y);
    blob.airborne = 1;
    world.events.push({ type: 'throw', speed, ...centre(blob), radius: blob.radius });
  }
  if (standing.length) world.bumps++;
}

// Holding both controls charges the bump; letting either go fires it.
function bump(world, { left, right }) {
  if (left && right) {
    world.charge = Math.min(world.charge + DT, RULES.chargeSeconds);
    return;
  }
  if (world.charge >= RULES.minCharge) {
    world.events.push({ type: 'jolt', strength: chargeLevel(world) });
    throwBlobs(world);
  }
  world.charge = 0;
}

// Air drag everywhere, and a steady rolling resistance on the floor, which may
// itself be moving. A deck also grips: while the world is level the blob rides
// it, and the more the world tilts the freer it is to roll off.
function resist(blob, { floor, deck }, tilt) {
  const own = velocity(blob);
  const v = { x: own.x - (deck?.vx ?? 0), y: own.y - (deck?.vy ?? 0) };
  const speed = length(v.x, v.y);
  const drag = RULES.airDrag * DT;
  const roll = floor && speed > 0 ? Math.min(RULES.rollResistance * DT, speed) / speed : 0;
  const grip = deck ? RULES.deckGrip * (1 - Math.abs(tilt) / RULES.maxTilt) * DT : 0;
  for (let i = 0; i < blob.n; i++) {
    blob.vx[i] -= blob.vx[i] * drag + v.x * (roll + grip);
    blob.vy[i] -= blob.vy[i] * drag + v.y * roll;
  }
}

function settle(world, blob, touch) {
  dampWobble(blob, DT);
  resist(blob, touch, world.tilt);
  blob.sore = Math.max(0, blob.sore - DT);
  const thrown = blob.airborne >= 1 && velocity(blob).y > 1;
  blob.airborne = touch.floor && !thrown ? 0 : blob.airborne + DT;
  if (touch.impact > 1.2) world.events.push({ type: 'hit', ...touch, id: blob.id });
}

// What each thing does before the blobs move: air blows, moving decks take
// their places. Returns those decks.
function meetThings(world) {
  const time = world.steps * DT;
  const decks = [];
  for (const thing of world.things) {
    const kind = KINDS[thing.kind];
    if (kind.deck) decks.push(kind.deck(thing, time, DT));
    if (kind.blow) for (const blob of world.blobs) kind.blow(thing, blob, DT);
  }
  return decks;
}

// And after they have moved: what was touched answers.
function touchThings(world) {
  for (const thing of world.things) {
    const { touch } = KINDS[thing.kind];
    if (touch) for (const blob of world.blobs) if (!blob.gone) touch(thing, world, blob);
  }
}

function simulate(world) {
  const gx = RULES.gravity * sin(world.tilt);
  const gy = -RULES.gravity * cos(world.tilt);
  const squat = RULES.squat * chargeLevel(world);
  const { blobs, geometry } = world;
  blobs.forEach(swell);
  const decks = meetThings(world);
  const touches = blobs.map(newTouch);
  const dt = DT / SUBSTEPS;
  for (let i = 0; i < SUBSTEPS; i++) {
    for (const blob of blobs) integrate(blob, gx, gy, squat, dt);
    collideBlobs(blobs);
    blobs.forEach((blob, k) => collide(blob, geometry, decks, touches[k]));
  }
  blobs.forEach((blob, k) => settle(world, blob, touches[k]));
}

// A gate gives way under one blob heavy enough, standing on its plate.
function pressPlates(world) {
  (world.level.gates ?? []).forEach((gate, i) => {
    const [from, to] = gate.plate;
    const presses = (blob) => blob.size >= gate.weight && grounded(blob) && centre(blob).x >= from && centre(blob).x <= to;
    if (world.opened.has(i) || !world.blobs.some(presses)) return;
    world.opened.add(i);
    world.geometry = buildGeometry(world.level, world.opened);
    world.events.push({ type: 'gate', x: gate.x, y: heightAt(world.geometry, gate.x), gate: i });
  });
}

export function distanceToFlag(world, blob) {
  const c = centre(blob);
  const { x, y } = world.flag;
  return length(c.x - x, c.y - clamp(c.y, y, y + RULES.flagHeight));
}

// Blobs at the flag go home; blobs far down a pit are lost.
function leave(world) {
  const floor = world.geometry.lowest - RULES.lostBelow;
  world.blobs = world.blobs.filter((blob) => {
    if (blob.gone) return false;
    if (distanceToFlag(world, blob) <= RULES.flagReach) {
      world.arrived += blob.size;
      world.events.push({ type: 'home', ...centre(blob), size: blob.size });
      return false;
    }
    if (centre(blob).y >= floor) return true;
    world.lost += blob.size;
    world.events.push({ type: 'lost', ...centre(blob), size: blob.size });
    return false;
  });
}

// With no blob left: finished if any came home, otherwise the level starts over.
function conclude(world) {
  if (world.finished || world.blobs.length) return;
  if (world.arrived === 0) {
    const events = [...world.events, { type: 'over' }];
    Object.assign(world, createWorld(world.level), { events });
    return;
  }
  world.finished = true;
  world.finishTime = world.steps * DT;
  world.events.push({ type: 'finish', ...world.flag });
}

export function step(world, controls) {
  world.events = [];
  world.steps++;
  moveTilt(world, controls);
  if (controls.split && !world.splitHeld) split(world);
  world.splitHeld = Boolean(controls.split);
  bump(world, controls);
  simulate(world);
  touchThings(world);
  eat(world);
  if (controls.gather) gather(world);
  pressPlates(world);
  leave(world);
  conclude(world);
  return world;
}
