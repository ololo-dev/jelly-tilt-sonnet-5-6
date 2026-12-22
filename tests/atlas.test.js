// The world as a whole: stars, what is kept, which levels are open, and the map.
import assert from 'node:assert/strict';
import test from 'node:test';
import { countStars, frontier, isOpen, record, starsFor } from '../src/core/progress.js';
import { HOLDS, play } from '../src/core/replay.js';
import { createSession } from '../src/core/session.js';
import { createWorld, step } from '../src/core/world.js';
import { layout, leg } from '../src/web/map/layout.js';
import { createMap, placeMarkup, stateOf, totalStars } from '../src/web/map/map.js';
import { createStorage } from '../src/web/storage.js';
import { drawn, nothing } from './canvas.js';
import { LEVELS } from './helpers.js';

const IDLE = { left: false, right: false, split: false, gather: false };
const ALL = { finish: true, berries: true, par: true };
const finished = (count) => Object.fromEntries(LEVELS.slice(0, count).map((level) => [level.id, { best: 9, stars: ALL }]));

test('the world has twelve levels, each its own place with a par and a landmark', () => {
  assert.equal(LEVELS.length, 12);
  for (const key of ['name', 'landmark']) assert.equal(new Set(LEVELS.map((level) => level[key])).size, 12, key);
  assert.equal(new Set(LEVELS.map((level) => JSON.stringify(level.ground))).size, 12, 'no layout twice');
  for (const level of LEVELS) assert.ok(level.par > 0, level.name);
});

test('the last level uses all four things, and the squeeze, the split and the gather', () => {
  const last = LEVELS.at(-1);
  assert.equal(new Set(last.things.map((thing) => thing.kind)).size, 4);
  const moves = new Set(last.walkthrough.map(([, move]) => move));
  for (const move of ['split', 'gather', 'both']) assert.ok(moves.has(move), move);
  assert.ok(last.blocks.length && last.gates.length);
});

test('every walkthrough eats every berry inside its par: three stars', () => {
  for (const level of LEVELS) {
    const result = play(level);
    assert.deepEqual([result.finished, result.berries, result.stars], [true, result.of, 3], level.name);
    assert.ok(result.time <= level.par, `${level.name}: ${result.time} over ${level.par}`);
    assert.equal(result.name, level.name);
  }
});

test('no level can be finished by holding one key', () => {
  for (const level of LEVELS) {
    for (const hold of ['left', 'right']) {
      const world = createWorld(level);
      for (let i = 0; i < 120 * 40 && !world.finished; i++) step(world, HOLDS[hold]);
      assert.ok(!world.finished, `${level.name}, holding ${hold}`);
    }
  }
});

test('one star for finishing, one for every berry, one for beating the par', () => {
  const level = { par: 20 };
  assert.deepEqual(starsFor(level, { time: 20, berries: 5, of: 5 }), ALL);
  assert.deepEqual(starsFor(level, { time: 21, berries: 4, of: 5 }), { finish: true, berries: false, par: false });
  assert.equal(countStars(undefined), 0);
  assert.equal(countStars({ finish: true, par: true }), 2);
});

test('the record keeps the best time and every star ever earned', () => {
  const first = record({}, 1, 30, { finish: true, berries: true, par: false });
  const second = record(first, 1, 18, { finish: true, berries: false, par: true });
  assert.deepEqual(second[1], { best: 18, stars: ALL });
  assert.equal(record(second, 1, 40, { finish: true })[1].best, 18);
});

test('a level opens when the one before it is finished; the first is always open', () => {
  assert.deepEqual([0, 1, 2].map((i) => isOpen(LEVELS, {}, i)), [true, false, false]);
  assert.deepEqual([0, 1, 2].map((i) => isOpen(LEVELS, finished(1), i)), [true, true, false]);
  assert.ok(!isOpen(LEVELS, finished(12), 12));
  assert.deepEqual([frontier(LEVELS, {}), frontier(LEVELS, finished(4)), frontier(LEVELS, finished(12))], [0, 4, 11]);
});

test('a closed level is not started; a finished one opens the next and is recorded', () => {
  const session = createSession(LEVELS);
  assert.deepEqual([session.index, session.start(1), session.next(), session.result], [0, false, false, null]);
  session.toggleDemo();
  while (!session.result) session.advance(IDLE);
  assert.deepEqual(session.result.stars, ALL);
  assert.deepEqual([session.result.isBest, session.result.par], [true, LEVELS[0].par]);
  assert.equal(session.kept[1].best, session.result.time);
  assert.ok(session.isOpen(1));
  session.advance(IDLE);
  assert.ok(session.next());
  assert.deepEqual([session.index, session.demo, session.result], [1, true, null]);
  session.restart();
  assert.equal(session.world.steps, 0);
});

test('what was kept is where the journey resumes, until it is forgotten', () => {
  const session = createSession(LEVELS, finished(3));
  assert.equal(session.index, 3);
  assert.ok(session.start(1));
  assert.equal(session.world.level.id, 2);
  session.forget();
  assert.deepEqual([session.index, session.kept, session.isOpen(1)], [0, {}, false]);
});

function memory() {
  const kept = new Map();
  return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: (key) => kept.delete(key) };
}

test('the record survives closing the page', () => {
  const shelf = memory();
  createStorage(() => shelf).save(finished(2));
  const again = createStorage(() => shelf);
  assert.deepEqual(again.load(), finished(2));
  again.clear();
  assert.deepEqual(again.load(), {});
});

test('a browser that will not keep things, or kept rubbish, starts afresh', () => {
  const refused = createStorage(() => {
    throw new Error('no storage');
  });
  refused.save(finished(2));
  refused.clear();
  assert.deepEqual(refused.load(), {});
  const shelf = memory();
  shelf.setItem('dollop.world', '{"1":{"best":"soon"},"2":{"best":4,"stars":{}},"3":null}');
  assert.deepEqual(createStorage(() => shelf).load(), { 2: { best: 4, stars: {} } });
  shelf.setItem('dollop.world', 'not json');
  assert.deepEqual(createStorage(() => shelf).load(), {});
});

test('the map places any number of levels apart, on wide, tall and short screens', () => {
  for (const [width, height] of [[1280, 720], [800, 900], [375, 667], [667, 375]]) {
    for (const count of [12, 13]) {
      const { places, ...size } = layout(count, width, height);
      assert.equal(places.length, count);
      for (const [i, a] of places.entries()) {
        assert.ok(a.x > 50 && a.x < size.width - 50 && a.y > 60 && a.y < size.height - 60, `${width}x${height} place ${i}`);
        for (const b of places.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 120, 'no two crowd');
      }
    }
  }
});

test('a narrow screen scrolls up the path, a short one along it, a wide one shows it whole', () => {
  assert.ok(layout(12, 375, 667).height > 2000);
  assert.ok(layout(12, 667, 375).width > 2000);
  assert.deepEqual([layout(12, 1280, 720).width, layout(12, 1280, 720).height], [1280, 720]);
});

test('the path between two places runs from one to the other', () => {
  const places = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 200, y: 0 }];
  const points = leg(places, 0, 10);
  assert.ok(points.every((p, i) => i === 0 || p.x > points[i - 1].x));
  assert.ok(points[0].x < 20 && points.at(-1).x > 80);
});

test('a place tells its name, stars and best time, and a closed one cannot be pressed', () => {
  const done = placeMarkup({ number: 3, name: 'A <&> place', state: 'done', entry: { best: 12.345, stars: { finish: true, par: true } }, here: true, x: 10, y: 20 });
  assert.match(done, /Level 3, A &#60;&#38;&#62; place: 2 of 3 stars, best 12\.3\d seconds, you are here/);
  assert.match(done, /class="dollop"/);
  assert.equal(done.match(/class="on"/g).length, 2);
  const closed = placeMarkup({ number: 4, name: 'Far', state: 'closed', x: 0, y: 0 });
  assert.match(closed, /disabled/);
  assert.match(closed, /Locked/);
  assert.match(placeMarkup({ number: 1, name: 'New', state: 'open', x: 0, y: 0 }), /open, not yet finished.*Play/);
});

// Just enough of a document for the map screen.
function fakePage() {
  const make = (extra) => Object.assign(new EventTarget(), { style: {}, getContext: nothing, ...extra });
  const nodes = {
    scroll: make({ clientWidth: 375, clientHeight: 667 }),
    places: make({ innerHTML: '', querySelector: () => ({ focus: () => {} }) }),
    confirm: make({ returnValue: '', showModal: () => {} }),
    world: make(),
    terrain: make(),
    life: make(),
    total: make(),
    forget: make(),
  };
  return { nodes, page: { getElementById: (id) => nodes[id], defaultView: { devicePixelRatio: 2 } } };
}

const fire = (target, type, props) => {
  const event = new Event(type, { cancelable: true });
  for (const [key, value] of Object.entries(props ?? {})) Object.defineProperty(event, key, { value });
  target.dispatchEvent(event);
  return event;
};

test('the map is drawn with the journey so far and the player on it', () => {
  const { nodes, page } = fakePage();
  const map = createMap(page, {});
  const session = createSession(LEVELS, finished(4));
  drawn.calls = 0;
  map.show(session, 4);
  assert.ok(drawn.calls > 2000);
  assert.equal(nodes.total.textContent, '★ 12 / 36');
  assert.equal(totalStars(session), 12);
  assert.deepEqual([0, 4, 5].map((i) => stateOf(session, i)), ['done', 'open', 'closed']);
  assert.equal(nodes.places.innerHTML.match(/<li /g).length, 12);
  assert.ok(nodes.scroll.scrollTop > 0);
  drawn.calls = 0;
  map.live(2);
  assert.ok(drawn.calls > 100, 'the plants and creatures of the map move');
});

test('a place is started by pressing it; forgetting asks first', () => {
  const { nodes, page } = fakePage();
  const calls = [];
  createMap(page, { start: (i) => calls.push(i), forget: () => calls.push('forgot') });
  const button = { dataset: { level: '2' }, disabled: false, closest: () => button };
  fire(nodes.places, 'click', { target: button });
  fire(nodes.places, 'click', { target: { closest: () => ({ ...button, disabled: true }) } });
  fire(nodes.forget, 'click');
  nodes.confirm.returnValue = 'keep';
  fire(nodes.confirm, 'close');
  nodes.confirm.returnValue = 'forget';
  fire(nodes.confirm, 'close');
  assert.deepEqual(calls, [1, 'forgot']);
});

test('arrows walk from place to place', () => {
  const { nodes, page } = fakePage();
  createMap(page, {});
  const asked = [];
  nodes.places.querySelector = (selector) => ({ focus: () => asked.push(selector) });
  const target = { dataset: { level: '3' } };
  assert.ok(fire(nodes.places, 'keydown', { code: 'ArrowRight', target }).defaultPrevented);
  fire(nodes.places, 'keydown', { code: 'ArrowDown', target });
  assert.ok(!fire(nodes.places, 'keydown', { code: 'Enter', target }).defaultPrevented);
  assert.deepEqual(asked, ['button[data-level="4"]:enabled', 'button[data-level="2"]:enabled']);
});
