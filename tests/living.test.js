// The living world: regions, plants, creatures, faces and less motion.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { buildGeometry, heightAt } from '../src/core/level.js';
import { createBlob, centre } from '../src/core/softbody.js';
import { createCalm } from '../src/web/calm.js';
import { createCamera, viewport } from '../src/web/camera.js';
import { createEffects } from '../src/web/draw/effects.js';
import { drawFace, moodOf } from '../src/web/draw/face.js';
import { drawGravity } from '../src/web/draw/gravity.js';
import { KINDS, behave, settle } from '../src/web/living/habits.js';
import { drawCreature } from '../src/web/living/fauna.js';
import { drawPlants } from '../src/web/living/flora.js';
import { clearings, grow, isClear, sway } from '../src/web/living/plants.js';
import { createReactions, gaze, squeezed } from '../src/web/living/reactions.js';
import { REGIONS } from '../src/web/living/regions.js';
import { createScenery } from '../src/web/living/scenery.js';
import { layout } from '../src/web/map/layout.js';
import { drawLife, inhabit } from '../src/web/map/life.js';
import { createScene } from '../src/web/scene.js';
import { createStorage } from '../src/web/storage.js';
import { createWorld, step } from '../src/core/world.js';
import { drawn, nothing } from './canvas.js';

import { LEVELS, MEADOW } from './helpers.js';

// Node has no canvas paths; the ground is drawn through one.
globalThis.Path2D = function () {
  return nothing();
};

const flat = buildGeometry({ ground: [[0, 9], [0, 2], [30, 2], [30, 9]] });
const DT = 1 / 60;
const calmSeen = { blobs: [], tilt: 0, jolt: 0, time: 0, dt: DT };
const run = (step, seconds) => {
  for (let i = 0; i < seconds / DT; i++) step(i * DT);
};

test('the world has three regions, met in order, each with creatures of its own', () => {
  assert.deepEqual([...new Set(LEVELS.map((level) => level.region))], ['downs', 'ember', 'moon']);
  const all = Object.values(REGIONS).flatMap((region) => region.creatures);
  assert.equal(new Set(all).size, all.length, 'no creature lives in two regions');
  for (const region of Object.values(REGIONS)) {
    assert.deepEqual(region.creatures.map((kind) => KINDS[kind].habit).sort(), ['busy', 'curious', 'shy']);
  }
  for (const level of LEVELS) {
    assert.ok(level.creatures.every(([kind]) => REGIONS[level.region].creatures.includes(kind)), level.name);
    assert.equal(new Set(level.creatures.map(([kind]) => kind)).size, 3, level.name);
  }
});

test('every level grows three kinds of plant, the same on every visit, clear of the things', () => {
  for (const level of LEVELS) {
    const geometry = buildGeometry(level);
    const plants = grow(level, geometry);
    assert.deepEqual(grow(level, geometry), plants, level.name);
    const ground = plants.filter((p) => p.kind !== 'vine');
    assert.ok(new Set(ground.map((p) => p.kind)).size >= 3, level.name);
    const zones = clearings(level);
    assert.ok(ground.every((p) => isClear(zones, p.x) && p.y === heightAt(geometry, p.x)), level.name);
    for (const [, x] of level.creatures) assert.ok(isClear(zones, x), `${level.name}: a creature at ${x}`);
  }
});

test('plants hang the way gravity pulls, and swing back', () => {
  const plants = grow(MEADOW, flat);
  const mean = () => plants.reduce((sum, p) => sum + p.angle, 0) / plants.length;
  run(() => sway(plants, { ...calmSeen, tilt: 0.52 }), 3);
  assert.ok(mean() > 0.6, `${mean()}`);
  run(() => sway(plants, { ...calmSeen, tilt: -0.52 }), 3);
  assert.ok(mean() < -0.6);
  run(() => sway(plants, calmSeen), 4);
  assert.ok(Math.abs(mean()) < 0.1);
});

test('a blob rolling through bends them, a bump shakes them, and they settle', () => {
  const plant = () => ({ kind: 'grass', x: 10, y: 2, height: 0.5, hue: 0.5, angle: 0, spin: 0 });
  const pushed = [plant()];
  run(() => sway(pushed, { ...calmSeen, blobs: [{ x: 9.7, y: 2.5, r: 0.5, vx: 3 }] }), 0.2);
  assert.ok(pushed[0].angle > 0.3);
  run(() => sway(pushed, { ...calmSeen, blobs: [{ x: 9.7, y: 9, r: 0.5, vx: 3 }] }), 3);
  assert.ok(Math.abs(pushed[0].angle) < 0.1, 'a blob high above touches nothing');
  const bumped = [plant(), plant()];
  sway(bumped, { ...calmSeen, jolt: 1 });
  assert.ok(bumped[0].spin < -4 && bumped[1].spin > 4);
});

function alone(kind, at = 15) {
  const creatures = settle([[kind, at]], flat);
  const see = (seconds, seen = {}) => run(() => behave(creatures, flat, { ...calmSeen, ...seen }), seconds);
  return { c: creatures[0], see };
}
const blobAt = (x, y = 2.5) => [{ x, y, r: 0.5, vx: 0 }];

test('a shy creature flees or goes to ground, then comes home', () => {
  const puffkin = alone('puffkin');
  puffkin.see(1.2, { blobs: blobAt(13.5) });
  assert.ok(puffkin.c.x > 16.5);
  puffkin.see(12);
  assert.ok(Math.abs(puffkin.c.x - 15) < 0.3);
  const cornered = alone('puffkin');
  cornered.see(4, { blobs: blobAt(14) });
  cornered.see(1, { blobs: blobAt(cornered.c.max - 1.5) });
  const nib = alone('nib');
  nib.see(1, { blobs: blobAt(13.5) });
  assert.ok(nib.c.hide > 0.9 && Math.abs(nib.c.x - 15) < 0.1);
  nib.see(5);
  assert.ok(nib.c.hide < 0.1);
});

test('a curious one watches and follows, but keeps its distance', () => {
  const gawp = alone('gawp');
  gawp.see(1.5, { blobs: blobAt(18) });
  assert.ok(gawp.c.x > 15.8 && gawp.c.look.x > 0.5 && gawp.c.face === 1);
  gawp.see(1, { blobs: blobAt(gawp.c.x + 0.6) });
  assert.ok(gawp.c.vx < 0, 'too close');
  gawp.see(8, { blobs: blobAt(29) });
  assert.ok(Math.abs(gawp.c.x - 15) < 0.3 && gawp.c.look.y === 0);
});

test('a busy one carries on with its own business, whoever is near', () => {
  const trundle = alone('trundle');
  const busy = alone('trundle');
  let far = 0;
  for (let i = 0; i < 40; i++) {
    trundle.see(0.5);
    busy.see(0.5, { blobs: blobAt(15.5) });
    far = Math.max(far, Math.abs(trundle.c.x - 15));
  }
  assert.equal(busy.c.x, trundle.c.x);
  assert.ok(far > 1 && far < 1.6);
});

test('on a tilt some slide and some cling; at a bump they jump or take off', () => {
  const rollo = alone('rollo');
  rollo.see(1.5, { tilt: 0.52 });
  assert.ok(rollo.c.x > 16.2 && rollo.c.crouch === 0);
  const trundle = alone('trundle');
  trundle.see(1.5, { tilt: 0.52 });
  assert.ok(trundle.c.crouch > 0.9 && Math.abs(trundle.c.x - 15) < 0.2);
  for (const [kind, least] of [['puffkin', 0.3], ['gawp', 0.6]]) {
    const one = alone(kind);
    behave([one.c], flat, { ...calmSeen, jolt: 1 });
    let top = 0;
    for (let i = 0; i < 40; i++) top = Math.max(top, (one.see(DT), one.c.lift));
    assert.ok(top > least, `${kind} ${top}`);
    one.see(3);
    assert.equal(one.c.lift, 0);
  }
  const moth = alone('moth');
  moth.see(2);
  assert.ok(Math.abs(moth.c.lift - KINDS.moth.flies) < 0.1);
});

test('walkers keep to even ground', () => {
  const stepped = buildGeometry({ ground: [[0, 9], [0, 2], [10, 2], [10, 4], [14, 4], [14, 2], [30, 2], [30, 9]] });
  const [c] = settle([['puffkin', 12]], stepped);
  assert.ok(c.min >= 10 && c.max < 14);
});

test('every plant and creature draws, whatever it is doing', () => {
  const ctx = nothing();
  drawn.calls = 0;
  const kinds = [...new Set(Object.values(REGIONS).flatMap((r) => r.plants.map(([kind]) => kind))), 'vine'];
  drawPlants(ctx, kinds.flatMap((kind) => [0.2, 0.8].map((hue) => ({ kind, x: 1, y: 1, height: 0.5, hue, angle: 0.4 }))), REGIONS.moon.grass);
  for (const kind of Object.keys(KINDS)) {
    for (const state of [{ lift: 0, vx: 0, age: 0 }, { lift: 1, vx: 1, age: 1.3, hide: 1 }]) {
      drawCreature(ctx, { kind, x: 2, y: 2, face: -1, hide: 0, crouch: 0.5, alarm: 0, look: { x: 1, y: 0 }, ...state }, KINDS[kind].flies);
    }
  }
  assert.ok(drawn.calls > 1000);
});

test('the scenery never touches the world', () => {
  const world = createWorld(MEADOW);
  const bare = createWorld(MEADOW);
  const scenery = createScenery(MEADOW, world.geometry);
  for (let i = 0; i < 600; i++) {
    step(world, { right: true });
    step(bare, { right: true });
    const blobs = world.blobs.map((b) => ({ ...centre(b), r: b.radius, vx: 1 }));
    scenery.update({ ...calmSeen, blobs, tilt: world.tilt });
  }
  assert.deepEqual(world.blobs, bare.blobs);
  for (const file of readdirSync(new URL('../src/core', import.meta.url), { recursive: true })) {
    if (!file.endsWith('.js')) continue;
    assert.ok(!readFileSync(new URL(`../src/core/${file}`, import.meta.url), 'utf8').includes('/web/'), file);
  }
});

test('with less motion the picture is upright and the scenery keeps still; gravity is shown', () => {
  const ctx = nothing();
  const effects = createEffects();
  const scene = createScene(ctx, effects);
  const world = createWorld(MEADOW);
  for (let i = 0; i < 100; i++) step(world, { right: true });
  effects.take([{ type: 'jolt', strength: 1 }, { type: 'hit', x: 3, y: 2, impact: 2.5, id: 0 }]);
  assert.equal(effects.state.bump, 1);
  const view = viewport(375, 667);
  for (const calm of [true, false]) {
    drawn.calls = 0;
    scene.draw(world, view, 2, { dt: DT, time: 3, idle: 0, gathering: false, calm });
    assert.ok(drawn.calls > 500);
    assert.equal(effects.state.bump, 0);
  }
  drawn.calls = 0;
  drawGravity(ctx, createCameraAt(3, 3), view, 2, world);
  assert.ok(drawn.calls > 10);
});

const createCameraAt = (x, y) => Object.assign(createCamera(), { x, y });

test('less motion follows the device until the player says otherwise, and is kept', () => {
  const kept = new Map();
  const shelf = () => ({ getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) });
  const media = { matches: true };
  const calm = createCalm(createStorage(shelf), media);
  assert.ok(calm.on);
  media.matches = false;
  assert.ok(!calm.on);
  calm.toggle();
  assert.ok(createCalm(createStorage(shelf), media).on);
  calm.toggle();
  media.matches = true;
  assert.ok(!createCalm(createStorage(shelf), media).on);
});

test('a jelly shows what has just happened to it', () => {
  const reactions = createReactions();
  const landed = new Set();
  const see = (blobs, dt = 0.1) => reactions.update(blobs, landed, dt);
  see([{ id: 0, size: 1 }]);
  assert.equal(reactions.of(0), null);
  see([{ id: 0, size: 2 }]);
  assert.equal(reactions.of(0), 'ate');
  see([{ id: 0, size: 2 }], 2);
  landed.add(0);
  see([{ id: 0, size: 2 }]);
  assert.deepEqual([reactions.of(0), landed.size], ['landed', 0]);
  see([{ id: 1, size: 1 }, { id: 2, size: 1 }]);
  assert.deepEqual([reactions.of(1), reactions.of(2), reactions.of(0)], ['born', 'born', null]);
  see([{ id: 3, size: 2 }]);
  assert.equal(reactions.of(3), 'joined');
  reactions.reset();
  see([{ id: 9, size: 1 }]);
  assert.equal(reactions.of(9), null);
});

test('singles do not all react as one, and waiting shows', () => {
  const still = { charge: 0, airborne: 0, speed: 0, wince: 0, idle: 0, time: 1 };
  assert.equal(new Set([0, 1, 2].map((id) => moodOf({ ...still, airborne: 1, id }))).size, 3);
  assert.equal(new Set([1, 2, 3, 4].map((id) => moodOf({ ...still, idle: 9.5, id, time: 2 }))).size > 1, true);
  assert.equal(moodOf({ ...still, idle: 20, id: 1 }), 'doze');
  assert.equal(moodOf({ ...still, idle: 7, id: 0, time: 4.2 }), 'yawn');
  assert.equal(moodOf({ ...still, squeezed: true }), 'strain');
  for (const feeling of ['born', 'joined', 'ate', 'landed']) assert.notEqual(moodOf({ ...still, feeling }), 'calm');
  const ctx = nothing();
  for (const mood of ['chomp', 'strain', 'doze', 'yawn', 'glad', 'startled']) drawFace(ctx, 30, mood, { x: 0, y: 0 }, 1.3);
});

test('a squeezed body is one pressed thin, and the eyes find what is interesting', () => {
  const blob = createBlob(5, 5);
  assert.ok(!squeezed(blob, centre(blob)));
  blob.y = Float64Array.from(blob.y, (y) => 5 + (y - 5) * 0.4);
  assert.ok(squeezed(blob, centre(blob)));
  const at = { x: 0, y: 0 };
  const see = (extra) => gaze(at, { x: 3, y: 0 }, { berries: [], creatures: [], idle: 0, time: 0, id: 1, ...extra });
  assert.equal(see({}).x, 1);
  assert.equal(see({ berries: [{ x: -2, y: 0 }] }).x, -1);
  assert.equal(see({ berries: [{ x: -2, y: 0, eaten: true }] }).x, 1);
  assert.ok(see({ creatures: [{ x: 0, y: 2, lift: 0 }] }).y < 0);
  assert.notDeepEqual(see({ idle: 5, time: 1 }), see({ idle: 5, time: 1, id: 2 }));
});

test('each region’s plants and creatures live on the map beside its levels', () => {
  const plan = layout(12, 375, 667);
  const items = inhabit(LEVELS, plan.places, LEVELS.map((_, i) => i > 4), plan.width);
  assert.equal(items.filter((item) => item.plant).length, 36);
  const creatures = items.filter((item) => item.kind);
  assert.equal(creatures.length, 12);
  assert.ok(creatures.every((item) => item.x >= 30 && item.x <= 345 && item.theme.creatures.includes(item.kind)));
  const ctx = nothing();
  drawn.calls = 0;
  drawLife(ctx, 2, items, 3, { left: 0, top: 0, width: 375, height: plan.height });
  const all = drawn.calls;
  drawn.calls = 0;
  drawLife(ctx, 2, items, 0, { left: 0, top: 0, width: 375, height: 300 });
  assert.ok(all > 500 && drawn.calls < all / 3, 'only what is in view');
});
