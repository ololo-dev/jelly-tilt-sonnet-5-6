// Smoke tests: every drawing runs against a canvas that only records.
import assert from 'node:assert/strict';
import test from 'node:test';
import { HOLDS } from '../src/core/replay.js';
import { createSession } from '../src/core/session.js';
import { velocity } from '../src/core/softbody.js';
import { createCamera, follow, settle, toScreen, viewport } from '../src/web/camera.js';
import { drawBlob } from '../src/web/draw/blob.js';
import { createEffects } from '../src/web/draw/effects.js';
import { drawFace } from '../src/web/draw/face.js';
import { themeOf } from '../src/web/living/regions.js';
import { createHud } from '../src/web/hud.js';
import { createScene } from '../src/web/scene.js';
import { drawn, nothing } from './canvas.js';
import { LEVELS, OPEN } from './helpers.js';

globalThis.Path2D = function () {
  return nothing();
};

// A session standing in level i, with every level open to it.
function sessionAt(i) {
  const session = createSession(LEVELS, { ...OPEN });
  session.start(i);
  return session;
}

const element = () => ({
  hidden: false,
  textContent: '',
  clientWidth: 200,
  clientHeight: 40,
  attributes: {},
  classes: new Set(),
  get classList() {
    return { toggle: (name, on) => (on ? this.classes.add(name) : this.classes.delete(name)) };
  },
  style: { setProperty: () => {} },
  setAttribute(name, value) {
    this.attributes[name] = value;
  },
  getContext: nothing,
});

const view = viewport(375, 667);
const frame = (effects, scene, world) => {
  drawn.calls = 0;
  effects.update(1 / 60);
  scene.draw(world, view, 2, { dt: 1 / 60, time: 3, idle: 0, gathering: false });
  return drawn.calls;
};

test('every level draws from start to finish, whatever happens in them', () => {
  const effects = createEffects();
  const scene = createScene(nothing(), effects);
  for (const i of LEVELS.keys()) {
    const session = sessionAt(i);
    session.toggleDemo();
    scene.reset();
    effects.clear();
    assert.ok(frame(effects, scene, session.world) > 1000);
    while (!session.world.finished) {
      session.advance({});
      effects.take(session.world.events);
      if (session.world.steps % 60 === 0 || session.world.events.length) frame(effects, scene, session.world);
    }
    assert.ok(frame(effects, scene, session.world) > 500);
  }
});

test('a page opened on a finished world still finds something to look at', () => {
  const session = createSession(LEVELS);
  session.world.blobs = [];
  const effects = createEffects();
  assert.ok(frame(effects, createScene(nothing(), effects), session.world) > 500);
});

test('a jelly of any size draws with every face', () => {
  const { world } = createSession(LEVELS);
  const ctx = nothing();
  const [blob] = world.blobs;
  for (const size of [1, 4]) {
    blob.size = size;
    for (const mood of ['calm', 'brace', 'wince', 'yum', 'hug', 'whee', 'doze', 'blink', 'keen']) {
      drawBlob(ctx, { camera: { x: 3, y: 3, tilt: 0.3 }, view, ratio: 1, geometry: world.geometry }, blob, { velocity: velocity(blob), mood, time: 1, look: { x: 0, y: 0 } });
      drawFace(ctx, 30, mood, { x: 0, y: 0 });
    }
  }
});

test('effects answer each event and then die away', () => {
  const effects = createEffects();
  const ctx = nothing();
  const here = { x: 1, y: 2, size: 3 };
  effects.take([
    { type: 'jolt', strength: 1 },
    { type: 'throw', ...here, speed: 7, radius: 0.5 },
    { type: 'hit', ...here, impact: 4, id: 0 },
    { type: 'hit', ...here, impact: 1.5, id: 1 },
    ...['eat', 'split', 'gather', 'home', 'lost', 'finish'].map((type) => ({ type, ...here })),
    { type: 'bounce', ...here, speed: 8, thing: 2 },
    { type: 'prick', ...here, id: 0 },
    { type: 'gate', ...here, gate: 0 },
  ]);
  assert.deepEqual([...effects.state.wince.keys()], [0]);
  assert.equal(effects.state.reachedFor, 0);
  assert.ok(Math.abs(effects.offset().y) > 0);
  effects.update(0.1);
  drawn.calls = 0;
  effects.draw(ctx);
  assert.ok(drawn.calls > 100);
  for (let i = 0; i < 60; i++) effects.update(0.1);
  assert.equal(effects.state.sunk.get(0), 1);
  assert.ok(effects.state.squash.get(2) > 5, 'the spring has long since settled');
  assert.equal(effects.state.wince.size, 0);
  drawn.calls = 0;
  effects.draw(ctx);
  assert.equal(drawn.calls, 0);
  // A level that starts over forgets its opened gate and reached flag.
  effects.take([{ type: 'over' }]);
  assert.deepEqual([effects.state.sunk.size, effects.state.reachedFor], [0, null]);
  effects.clear();
});

test('a level with no known region is in the downs', () => {
  assert.equal(themeOf({ region: 'aurora' }), themeOf({}));
  assert.notEqual(themeOf({ region: 'moon' }), themeOf({}));
});

function page() {
  const nodes = new Map();
  const hud = createHud({ getElementById: (id) => nodes.get(id) ?? nodes.set(id, element()).get(id) });
  const node = (id) => nodes.get(id);
  return { hud, node, text: (id) => node(id).textContent, shown: (id) => !node(id).hidden };
}

const tick = { ratio: 2, dt: 0.1 };
const finishDemo = (session, hud) => {
  session.toggleDemo();
  while (!session.result) {
    session.advance({});
    hud.say(session.world.events, session.world);
  }
  hud.update(session, {}, tick);
};

test('the readouts count berries, jelly left and jelly home, against the par', () => {
  const { hud, text, shown } = page();
  const session = sessionAt(1);
  session.toggleDemo();
  session.advance({});
  hud.update(session, HOLDS.right, tick);
  assert.deepEqual([text('berries'), text('left'), text('home'), text('level-name'), text('par')], ['0/6', '1', '0', '2 · Lantern Hollow', `/ par ${LEVELS[1].par}`]);
  assert.deepEqual([shown('finish'), shown('demo-note'), shown('toast')], [false, true, false]);
});

test('the card after a level shows the stars, the time against par and the berries', () => {
  const { hud, node, text, shown } = page();
  finishDemo(sessionAt(1), hud);
  assert.deepEqual([shown('finish'), shown('demo-note')], [true, false]);
  assert.equal(text('finish-title'), 'Lantern Hollow: done!');
  assert.match(text('finish-time'), /^\d+\.\d\d s$/);
  assert.deepEqual([text('finish-berries'), text('finish-par')], ['Berries 6/6', `Par ${LEVELS[1].par} s`]);
  assert.match(text('finish-more'), /^7 arrived · 2 bumps · best yet!$/);
  for (const star of ['finish', 'berries', 'par']) assert.ok(node(`star-${star}`).classes.has('won'), star);
  assert.ok(shown('next'));
});

test('after the last level the card leads back to the map', () => {
  const { hud, node, text, shown } = page();
  finishDemo(sessionAt(11), hud);
  assert.equal(text('finish-title'), 'You reached the summit!');
  assert.ok(!shown('next'));
  assert.ok(node('to-map').classes.has('lead'));
});

test('news is told as it happens', () => {
  const { hud, text, shown } = page();
  const session = createSession(LEVELS);
  const { world } = session;
  hud.say([{ type: 'lost' }], world);
  hud.update(session, {}, tick);
  assert.ok(shown('toast'));
  assert.equal(text('toast'), 'Down the pit! 1 jelly left');
  hud.say([{ type: 'gate' }], world);
  hud.say([{ type: 'over' }], world);
  hud.say([{ type: 'home' }], world);
  hud.say([{ type: 'eat' }], world);
  hud.update(session, {}, { ...tick, dt: 9 });
  assert.ok(!shown('toast'));
});

test('the map by the clock marks the things of every level', () => {
  const { hud, text } = page();
  for (const i of LEVELS.keys()) {
    hud.update(sessionAt(i), {}, tick);
    assert.ok(text('level-name').startsWith(`${i + 1} · `));
  }
});

test('a camera high up keeps the jelly near the middle, and settles on the flag at the end', () => {
  const view = viewport(1280, 720);
  const level = { lowest: 0, maxX: 60 };
  const camera = createCamera();
  follow(camera, view, level, [{ x: 30, y: 14, r: 0.5, vx: 0 }], 0.1);
  assert.equal(camera.y, 13);
  for (let i = 0; i < 100; i++) settle(camera, view, { x: 50, y: 9 }, 0.1);
  const at = toScreen(camera, view, 50, 9);
  assert.ok(Math.abs(at.x - 640) < 1 && at.y > 540 && at.y < 640, `${at.x}, ${at.y}`);
});
