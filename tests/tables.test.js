// The page's side of the leaderboard: the client, the name, the card and the panel.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createClient } from '../src/web/board/client.js';
import { createNaming } from '../src/web/board/naming.js';
import { createPanel } from '../src/web/board/panel.js';
import { createRanking } from '../src/web/board/ranking.js';
import { rowsMarkup, standing } from '../src/web/board/view.js';
import { createStorage } from '../src/web/storage.js';
import { ordinal } from '../src/web/text.js';
import { LEVELS } from './helpers.js';

const answer = (status, body) => async () => ({ ok: status < 300, status, json: async () => body });

test('the client says what the server said, or nothing if out of reach', async () => {
  const asked = [];
  const client = createClient(async (url, options) => {
    asked.push([url, options.method ?? 'GET']);
    return answer(200, { fine: 1 })();
  });
  assert.deepEqual(await client.tables(3, 'A & B'), { fine: 1 });
  await client.run(1);
  await client.submit({ level: 1 });
  assert.deepEqual(asked, [['api/tables?level=3&name=A+%26+B', 'GET'], ['api/run?level=1&name=', 'GET'], ['api/runs', 'POST']]);
  assert.deepEqual(await createClient(answer(422, { error: 'no' })).submit({}), { refused: 'no' });
  assert.equal(await createClient(answer(404, { error: 'no' })).submit({}), null);
  const dead = createClient(async () => {
    throw new Error('offline');
  });
  assert.equal(await dead.tables(1), null);
});

function shelf() {
  const kept = new Map();
  return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value), removeItem: (key) => kept.delete(key) };
}

test('the name is kept on the device, and so is “not now”', () => {
  const store = shelf();
  const storage = createStorage(() => store);
  assert.deepEqual([storage.name(), storage.declined()], [null, false]);
  storage.setName(' Pip ');
  storage.decline();
  const again = createStorage(() => store);
  assert.deepEqual([again.name(), again.declined()], [' Pip ', true]);
  const none = createStorage(() => {
    throw new Error('no storage');
  });
  none.setName('Ada');
  assert.equal(none.name(), 'Ada');
});

test('names in a table are text, the player’s row and the house’s are marked', () => {
  const rows = [
    { place: 1, name: 'Aunt Nettle', stars: 3, time: 9, house: true },
    { place: 2, name: '<img src=x>', stars: 1, time: 10.5 },
    { place: 3, name: 'me', stars: 2, time: 11 },
  ];
  const html = rowsMarkup(rows, { me: 'me', world: false });
  assert.ok(!html.includes('<img'));
  assert.match(html, /&#60;img src=x&#62;/);
  assert.match(html, /class="row house"/);
  assert.match(html, /class="row you"/);
  assert.equal(html.match(/data-row/g).length, 3);
  const world = rowsMarkup(rows, { me: null, world: true });
  assert.ok(!world.includes('data-row'));
  assert.equal(standing({ place: 2 }, rows), '');
  assert.equal(standing(null, rows), '');
  assert.equal(standing({ place: 14, stars: 2, time: 20 }, rows), 'You are 14th: 2 ★ in 20.00 s');
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 102, 111].map(ordinal), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '102nd', '111th']);
});

const RUN = { level: 1, steps: 100, moves: [[0, 'right']], watching: null };

function ranking({ name = null, declined = false, typed = 'Pip', replies = [{ kept: true, place: 2 }] } = {}) {
  const storage = createStorage(shelf);
  if (name) storage.setName(name);
  if (declined) storage.decline();
  const sent = [];
  const shown = [];
  const timers = [];
  const asked = [];
  const subject = createRanking({
    client: { submit: async (run) => (sent.push(run), replies[Math.min(sent.length, replies.length) - 1]) },
    storage,
    ask: async () => {
      asked.push(true);
      if (typed) storage.setName(typed);
      return storage.name();
    },
    show: (line, button) => shown.push([line, button]),
    wait: (fn) => timers.push(fn),
    cancel: () => {},
  });
  const settle = () => new Promise((done) => setImmediate(done));
  return { subject, storage, sent, shown, timers, asked, settle, last: () => shown.at(-1) };
}

test('the first finish asks for a name once the stars are down, then sends the run', async () => {
  const { subject, sent, timers, asked, settle, last } = ranking();
  subject.finished(RUN);
  assert.equal(asked.length, 0);
  timers[0]();
  await settle();
  assert.deepEqual(sent, [{ level: 1, name: 'Pip', steps: 100, moves: RUN.moves }]);
  assert.deepEqual(last(), ['You are 2nd on this level’s table!', undefined]);
  subject.finished(RUN);
  await settle();
  assert.deepEqual([asked.length, sent.length], [1, 2]);
});

test('leaving before the question puts it first', async () => {
  const { subject, asked, settle } = ranking();
  assert.ok(!subject.hold());
  subject.finished(RUN);
  assert.ok(subject.hold());
  await settle();
  assert.deepEqual([asked.length, subject.hold()], [1, false]);
});

test('a player who would rather not is not asked again, but may join', async () => {
  const { subject, timers, sent, asked, storage, settle, last } = ranking({ typed: null });
  subject.finished(RUN);
  timers[0]();
  await settle();
  assert.deepEqual([storage.declined(), sent.length, last()], [true, 0, ['Your run is not on the tables.', 'Add a name']]);
  subject.finished(RUN);
  assert.equal(timers.length, 1);
  await subject.act('Add a name');
  assert.equal(asked.length, 2);
});

test('demo and watched runs are not sent', () => {
  const { subject, sent, last } = ranking({ name: 'Pip' });
  subject.finished({ ...RUN, moves: null });
  assert.match(last()[0], /Demo runs are not ranked/);
  subject.finished({ ...RUN, watching: 'Ada' });
  assert.equal(last()[0], '');
  assert.equal(sent.length, 0);
});

test('out of reach can be tried again; a refusal can be answered with another name', async () => {
  const { subject, sent, asked, settle, last } = ranking({ name: 'Pip', replies: [null, { refused: 'No.' }, { kept: false, place: 3 }] });
  subject.finished(RUN);
  await settle();
  assert.deepEqual(last(), ['Tables out of reach. Your stars are safe here.', 'Try again']);
  await subject.act('Try again');
  assert.deepEqual(last(), ['No.', 'Change name']);
  await subject.act('Change name');
  assert.deepEqual([asked.length, sent.length, last()[0]], [1, 3, 'Your best here stays 3rd.']);
  await subject.act('Try again');
  assert.equal(sent.length, 3, 'nothing left to send');
});

test('an answer to an earlier run is ignored', async () => {
  const { subject, shown, settle } = ranking({ name: 'Pip' });
  subject.finished(RUN);
  subject.finished({ ...RUN, moves: null });
  await settle();
  assert.match(shown.at(-1)[0], /Demo/);
});

// Just enough of a document for the dialogs.
function fakePage() {
  const nodes = new Map();
  const make = () =>
    Object.assign(new EventTarget(), {
      open: false,
      value: '',
      textContent: '',
      attributes: {},
      setAttribute(key, value) {
        this.attributes[key] = value;
      },
      focus: () => {},
      showModal() {
        this.open = true;
      },
      close() {
        this.open = false;
        this.dispatchEvent(new Event('close'));
      },
    });
  const node = (id) => nodes.get(id) ?? nodes.set(id, make()).get(id);
  return { node, page: { getElementById: node } };
}

const fire = (target, type, props = {}) => {
  const event = new Event(type, { cancelable: true });
  for (const [key, value] of Object.entries(props)) Object.defineProperty(event, key, { value });
  target.dispatchEvent(event);
};

test('the name dialog takes a proper name only, or none', async () => {
  const { node, page } = fakePage();
  const storage = createStorage(shelf);
  const naming = createNaming(page, storage);
  const first = naming.ask();
  assert.equal(naming.ask(), first, 'asked once while open');
  node('name-input').value = 'x'.repeat(13);
  fire(node('name-form'), 'submit');
  assert.deepEqual([node('name-error').textContent, node('naming').open], ['At most 12 characters.', true]);
  node('name-input').value = 'Wobbly Ada';
  fire(node('name-form'), 'submit');
  assert.equal(await first, 'Wobbly Ada');
  const second = naming.ask();
  assert.equal(node('name-input').value, 'Wobbly Ada');
  fire(node('name-skip'), 'click');
  assert.equal(await second, 'Wobbly Ada');
});

const TABLES = {
  level: { rows: [{ place: 1, name: 'Aunt Nettle', stars: 3, time: 9, house: true }], you: null },
  world: { rows: [{ place: 1, name: 'Pip', stars: 30, time: 99 }], you: { place: 1 } },
};

function panel(replies = {}) {
  const { node, page } = fakePage();
  const asked = [];
  const watched = [];
  const timers = [];
  let name = null;
  const client = {
    tables: async (level, me) => (asked.push([level, me]), 'tables' in replies ? replies.tables : TABLES),
    run: async (level, who) => ('run' in replies ? replies.run : { name: who, moves: [] }),
  };
  const subject = createPanel(page, {
    client,
    levels: LEVELS,
    me: () => name,
    rename: async () => (name = 'Pip'),
    watch: (index, run) => watched.push([index, run.name]),
    repeat: (fn) => timers.push(fn),
    stop: () => {},
  });
  const settle = () => new Promise((done) => setImmediate(done));
  const click = (id, target) => fire(node(id), 'click', target ? { target } : {});
  return { subject, node, asked, watched, timers, settle, click };
}

test('the panel shows a level’s table, turns through levels and to the world', async () => {
  const { subject, node, asked, timers, settle, click } = panel();
  await subject.open(0);
  subject.open(5);
  assert.equal(node('board-level').textContent, '1 · Meadow Run');
  assert.match(node('board-rows').innerHTML, /Aunt Nettle/);
  assert.equal(node('board-name').textContent, 'Choose your name ✎');
  click('board-prev');
  assert.match(node('board-status').textContent, /Opening/);
  await settle();
  assert.equal(node('board-level').textContent, '12 · Moonfall Summit');
  click('board-next');
  click('tab-world');
  await settle();
  assert.ok(node('board-pick').hidden);
  assert.match(node('board-rows').innerHTML, /30<i/);
  click('tab-level');
  click('board-name');
  await settle();
  assert.equal(node('board-name').textContent, 'Your name: Pip ✎');
  timers[0]();
  await settle();
  assert.deepEqual(asked.at(-1), [1, 'Pip'], 'it looks again while open');
  click('board-close');
  assert.ok(!node('board').open);
});

test('picking an entry closes the panel and watches it', async () => {
  const { subject, node, watched, settle, click } = panel();
  await subject.open(2);
  click('board-rows', { closest: () => null });
  click('board-rows', { closest: () => ({ dataset: { row: '0' } }) });
  await settle();
  assert.deepEqual(watched, [[2, 'Aunt Nettle']]);
  assert.ok(!node('board').open);
});

test('out of reach, the panel says so', async () => {
  const gone = panel({ tables: null });
  await gone.subject.open(0);
  assert.match(gone.node('board-status').textContent, /out of reach/);
  assert.equal(gone.node('board-rows').innerHTML, '');
  const lost = panel({ run: null });
  await lost.subject.open(0);
  lost.click('board-rows', { closest: () => ({ dataset: { row: '0' } }) });
  await lost.settle();
  assert.match(lost.node('board-status').textContent, /out of reach/);
  const empty = panel({ tables: { level: { rows: [] }, world: { rows: [] } } });
  await empty.subject.open(0);
  assert.equal(empty.node('board-status').textContent, 'Nobody is here yet.');
});
