import assert from 'node:assert/strict';
import test from 'node:test';
import { createGameServer, resolve } from '../server.js';
import { createCamera, follow, toScreen, viewport } from '../src/web/camera.js';
import { moodOf } from '../src/web/draw/face.js';
import { offscreen } from '../src/web/draw/markers.js';
import { createBlob } from '../src/core/softbody.js';
import { createInput } from '../src/web/input.js';

const fire = (target, type, props = {}) => {
  const event = new Event(type, { cancelable: true });
  Object.assign(event, props);
  target.dispatchEvent(event);
  return event;
};

const NOTHING = { left: false, right: false, split: false, gather: false };

function setup() {
  const keys = new EventTarget();
  const buttons = Object.fromEntries(['left', 'right', 'split', 'gather'].map((name) => [name, new EventTarget()]));
  const calls = [];
  const actions = Object.fromEntries(['play', 'restart', 'demo', 'map', 'pause', 'next'].map((name) => [name, () => calls.push(name)]));
  return { keys, buttons, calls, input: createInput(keys, buttons, actions) };
}

test('arrows and A/D tilt; R, P, M, Esc and Enter act', () => {
  const { keys, calls, input } = setup();
  fire(keys, 'keydown', { code: 'ArrowLeft' });
  fire(keys, 'keydown', { code: 'KeyD' });
  assert.deepEqual(input.controls(), { ...NOTHING, left: true, right: true });
  fire(keys, 'keyup', { code: 'ArrowLeft' });
  assert.deepEqual(input.controls(), { ...NOTHING, right: true });
  fire(keys, 'blur');
  assert.deepEqual(input.controls(), NOTHING);
  calls.length = 0;
  for (const code of ['KeyR', 'KeyP', 'KeyM', 'Escape', 'Enter', 'KeyQ']) fire(keys, 'keydown', { code });
  fire(keys, 'keydown', { code: 'KeyR', repeat: true });
  assert.deepEqual(calls, ['restart', 'demo', 'map', 'pause', 'next']);
});

test('while the map is up the keys are its own', () => {
  const keys = new EventTarget();
  const input = createInput(keys, {}, { away: () => true });
  assert.equal(fire(keys, 'keydown', { code: 'ArrowRight' }).defaultPrevented, false);
  assert.equal(input.controls().right, false);
});

test('split is a press, even a very short one; gather is held', () => {
  const { keys, input } = setup();
  for (const code of ['KeyS', 'ArrowDown', 'Space']) {
    fire(keys, 'keydown', { code });
    fire(keys, 'keyup', { code });
    assert.equal(input.controls().split, true, code);
    assert.equal(input.controls().split, false, code);
  }
  fire(keys, 'keydown', { code: 'KeyW' });
  assert.equal(input.controls().gather, true);
  assert.equal(input.controls().gather, true);
  fire(keys, 'keyup', { code: 'KeyW' });
  assert.equal(input.controls().gather, false);
});

test('browser shortcuts, and Enter on a focused button, are left alone', () => {
  const { keys, calls } = setup();
  assert.equal(fire(keys, 'keydown', { code: 'KeyR', metaKey: true }).defaultPrevented, false);
  const button = Object.assign(new EventTarget(), { tagName: 'BUTTON' });
  createInput(button, {}, {});
  assert.equal(fire(button, 'keydown', { code: 'Enter' }).defaultPrevented, false);
  assert.deepEqual(calls, []);
});

test('gather can be held by one thumb while the other tilts', () => {
  const { buttons, input } = setup();
  fire(buttons.gather, 'pointerdown', { pointerId: 1 });
  fire(buttons.right, 'pointerdown', { pointerId: 2 });
  assert.deepEqual(input.controls(), { ...NOTHING, right: true, gather: true });
  fire(buttons.right, 'pointerup', { pointerId: 2 });
  assert.deepEqual(input.controls(), { ...NOTHING, gather: true });
  fire(buttons.gather, 'pointercancel', { pointerId: 1 });
  fire(buttons.split, 'pointerdown', { pointerId: 3 });
  fire(buttons.split, 'lostpointercapture', { pointerId: 3 });
  assert.deepEqual(input.controls(), { ...NOTHING, split: true });
  assert.ok(fire(buttons.left, 'contextmenu').defaultPrevented);
});

test('tilted right, the right side of the picture goes down', () => {
  const view = viewport(1280, 720);
  const camera = { x: 10, y: 2, tilt: Math.PI / 6 };
  const centre = toScreen(camera, view, 10, 2);
  assert.ok(toScreen(camera, view, 15, 2).y > centre.y);
  assert.ok(toScreen(camera, view, 5, 2).y < centre.y);
});

const LEVEL = { maxX: 50, lowest: 0.5 };
const blob = (x, y = 2.5, r = 0.5) => ({ x, y, r, vx: 0 });

function looking(width, height, blobs) {
  const view = viewport(width, height);
  const camera = createCamera();
  follow(camera, view, LEVEL, blobs, 0);
  return { view, camera };
}

function inView({ view, camera }, { x, y }) {
  return [-Math.PI / 6, 0, Math.PI / 6].every((tilt) => {
    const at = toScreen({ ...camera, tilt }, view, x, y);
    return at.x > 0 && at.x < view.width && at.y > 0 && at.y < view.height;
  });
}

test('one blob stays on screen all through a level, phone or desktop', () => {
  for (const [width, height] of [[1280, 720], [375, 667], [667, 375]]) {
    for (const x of [0.4, 3, 25, 47, 49.5]) {
      assert.ok(inView(looking(width, height, [blob(x)]), { x, y: 2.5 }), `${width}x${height} x=${x}`);
    }
  }
});

test('after a split the camera steps back to hold every blob', () => {
  const spread = [15, 17, 19, 21, 22].map((x) => blob(x));
  for (const [width, height] of [[1280, 720], [375, 667]]) {
    const seen = looking(width, height, spread);
    assert.ok(spread.every((b) => inView(seen, b)), `${width}x${height}`);
    assert.equal(seen.camera.zoom < 1, width < 400, 'only the narrow screen has to zoom out');
  }
});

test('blobs too far apart to frame are pointed at from the edge', () => {
  const { view, camera } = looking(375, 667, [blob(5), blob(30, 2.5, 1.2)]);
  assert.ok(Math.abs(camera.x - 30) < 2, 'stays with the biggest');
  const marks = offscreen({ ...camera, tilt: 0 }, view, [createBlob(5, 2.5), createBlob(30, 2.5, 6)]);
  assert.equal(marks.length, 1);
  assert.equal(marks[0].size, 1);
  assert.ok(marks[0].x < 40 && marks[0].x > 0);
});

test('the camera eases after the blobs and does not follow one down a pit', () => {
  const view = viewport(375, 667);
  const camera = createCamera();
  follow(camera, view, LEVEL, [blob(20)], 0);
  follow(camera, view, LEVEL, [blob(30)], 0.1);
  assert.ok(camera.x > 20 && camera.x < 30);
  const before = { ...camera };
  follow(camera, view, LEVEL, [blob(33, -8)], 1);
  assert.deepEqual(camera, before);
});

test('the face fits what is happening', () => {
  const calm = { charge: 0, airborne: 0, speed: 0, wince: 0, gathering: false, craving: false, idle: 0, time: 1 };
  const mood = (change) => moodOf({ ...calm, ...change });
  assert.deepEqual(
    [mood({}), mood({ charge: 0.5 }), mood({ wince: 0.2 }), mood({ craving: true }), mood({ gathering: true }),
      mood({ airborne: 0.4 }), mood({ idle: 9 }), mood({ time: 3.65 }), mood({ speed: 4 })],
    ['calm', 'brace', 'wince', 'yum', 'hug', 'whee', 'doze', 'blink', 'keen'],
  );
});

test('the server serves the game and its levels, and nothing else', async () => {
  assert.ok(resolve('/').endsWith('index.html'));
  assert.ok(resolve('/src/web/main.js'));
  assert.ok(resolve('/levels/index.json'));
  for (const url of ['/package.json', '/AGENTS.md', '/src/../server.js', '/..%2f..%2fetc/passwd']) {
    assert.equal(resolve(url), null, url);
  }
  const server = createGameServer();
  await new Promise((ready) => server.listen(0, ready));
  const base = `http://localhost:${server.address().port}`;
  try {
    const page = await fetch(`${base}/`);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /Tipping Hills/);
    assert.equal((await fetch(`${base}/levels/level2.json`)).status, 200);
    assert.equal((await fetch(`${base}/src/missing.js`)).status, 404);
    assert.equal((await fetch(`${base}/%zz`)).status, 404);
  } finally {
    server.close();
  }
});
