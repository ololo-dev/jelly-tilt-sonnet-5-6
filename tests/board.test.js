// The leaderboard's rules: recordings, names, judging, ranking and the server.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createGameServer } from '../server.js';
import { houseRun } from '../server/api.js';
import { createBoard } from '../server/board.js';
import { judge } from '../server/judge.js';
import { createStore } from '../server/store.js';
import { HOUSE_NAME, nameFault } from '../src/core/name.js';
import { LONGEST, createRecorder, isRecording } from '../src/core/recording.js';
import { createReplay, play } from '../src/core/replay.js';
import { createSession } from '../src/core/session.js';
import { LEVELS, MEADOW } from './helpers.js';

const IDLE = { left: false, right: false, split: false, gather: false };
const HOUSE = houseRun(MEADOW);

// Plays a level by hand with the controls its walkthrough holds, and `late`
// steps of standing still first.
function byHand(session, level, late = 0) {
  const controls = createReplay(level.walkthrough);
  for (let i = 0; i < late; i++) session.advance(IDLE);
  while (!session.result) session.advance(controls(session.world.steps - late));
  return session.result;
}

test('a run by hand is recorded so that it replays to the very same time', async () => {
  const hollow = LEVELS[1]; // tilts, bumps, a split and a gather
  const session = createSession(LEVELS, { 1: { best: 9, stars: {} } });
  const result = byHand(session, hollow);
  const moves = new Set(result.moves.map(([, move]) => move));
  for (const move of ['right', 'both', 'split', 'gather', 'release']) assert.ok(moves.has(move), move);
  assert.deepEqual(await judge(hollow, result.moves, result.steps), { time: result.time, stars: 3, steps: result.steps });
});

test('the recording ends at the flag, though the world goes on', () => {
  const session = createSession(LEVELS);
  const { moves, steps } = byHand(session, MEADOW);
  const length = moves.length;
  for (let i = 0; i < 60; i++) session.advance({ ...IDLE, left: true });
  assert.equal(moves.length, length);
  assert.ok(isRecording(moves, steps));
});

test('only a run all by hand has a recording', () => {
  const session = createSession(LEVELS);
  session.toggleDemo();
  for (let i = 0; i < 60; i++) session.advance(IDLE);
  session.takeOver();
  while (!session.result) session.advance(IDLE) && session.world.steps > 5000 && session.toggleDemo();
  assert.equal(session.result.moves, null);
});

test('a recorder writes down changes only', () => {
  const recorder = createRecorder();
  const right = { ...IDLE, right: true };
  [IDLE, right, right, { ...right, gather: true }, { ...IDLE, split: true }, IDLE].forEach((c, step) => recorder.note(step, c));
  assert.deepEqual(recorder.moves, [[1, 'right'], [3, 'gather'], [4, 'none'], [4, 'release'], [4, 'split']]);
});

test('watching plays the run, in a level open or not, and earns nothing', () => {
  const session = createSession(LEVELS);
  const spring = LEVELS[2];
  session.watch(2, spring.walkthrough, 'Pip');
  assert.deepEqual([session.watching, session.demo, session.hasNext, session.here], ['Pip', false, false, 0]);
  session.takeOver();
  session.toggleDemo();
  while (!session.result) session.advance({ ...IDLE, left: true });
  assert.deepEqual([session.result.watching, session.result.moves, session.result.isBest, session.kept], ['Pip', null, false, {}]);
  assert.equal(session.next(), false);
  session.restart();
  assert.deepEqual([session.watching, session.world.steps], ['Pip', 0]);
  assert.ok(session.start(0));
  assert.equal(session.watching, null);
});

test('a name is 1 to 12 characters of plain text, and not the house’s', () => {
  for (const good of ['a', 'Twelve chars', '<b>x</b>', 'O’Hara', '🍓🍓🍓🍓🍓🍓🍓🍓🍓🍓🍓🍓', '__proto__']) assert.equal(nameFault(good), null, good);
  for (const bad of ['', '   ', 'thirteen char', 'a\nb', 'a\u202eb', HOUSE_NAME, ' aunt nettle ', 7, undefined]) assert.ok(nameFault(bad), String(bad));
});

test('a recording that could not be one is not played', () => {
  assert.ok(isRecording([[0, 'right'], [0, 'split']], 10));
  for (const [moves, steps] of [
    [[], LONGEST + 1], [[], 0], [[], 1.5], ['right', 10], [[[0, 'jump']], 10], [[[0]], 10], [[null], 10],
    [[[5, 'left'], [4, 'right']], 10], [[[10, 'left']], 10], [[[-1, 'left']], 10], [Array(31).fill([0, 'split']), 10],
  ]) assert.ok(!isRecording(moves, steps), JSON.stringify([moves, steps]).slice(0, 60));
});

test('the judge gives what the recording gives, or nothing', async () => {
  assert.deepEqual(await judge(MEADOW, HOUSE.moves, HOUSE.steps), { time: HOUSE.time, stars: 3, steps: HOUSE.steps });
  assert.equal(await judge(MEADOW, HOUSE.moves, HOUSE.steps - 1), null);
  assert.equal(await judge(MEADOW, [[0, 'right']], 2000), null);
  assert.equal(await judge(MEADOW, HOUSE.moves, LONGEST + 1), null);
});

test('a run that starts the level over is nothing', async () => {
  const pit = { ...MEADOW, ground: [[0, 8], [0, 2], [50, 2], [50, 8]], pits: [[5, 40]] };
  assert.equal(await judge(pit, [[0, 'right']], 3000), null);
});

test('the house run is the walkthrough, and its recording replays', async () => {
  for (const level of [MEADOW, LEVELS[5]]) {
    const house = houseRun(level);
    assert.equal(Math.round(house.time * 1000) / 1000, play(level).time);
    assert.equal((await judge(level, house.moves, house.steps)).time, house.time);
  }
});

const run = (stars, time) => ({ stars, time, steps: 1, moves: [] });
const table = (board, id = 1) => board.level(id).rows.map((row) => row.name);
const houses = () => run(1, 50);

test('a table ranks by stars, then time, then who came first, one row a name', () => {
  const board = createBoard(LEVELS, houses);
  assert.deepEqual(table(board), [HOUSE_NAME]);
  assert.ok(board.enter(1, 'slow', run(3, 30)));
  assert.ok(board.enter(1, 'fast', run(2, 10)));
  assert.ok(board.enter(1, 'late', run(3, 30)));
  assert.deepEqual(table(board), ['slow', 'late', 'fast', HOUSE_NAME]);
  assert.ok(!board.enter(1, 'slow', run(3, 31)), 'a slower run does not replace a better one');
  assert.ok(!board.enter(1, 'slow', run(2, 1)));
  assert.ok(!board.enter(1, 'late', run(3, 30)), 'nor an equal one');
  assert.ok(board.enter(1, 'late', run(3, 29)));
  assert.deepEqual(table(board), ['late', 'slow', 'fast', HOUSE_NAME]);
});

test('ten rows are shown, and a player below them is told their place', () => {
  const board = createBoard(LEVELS, houses);
  for (let i = 0; i < 14; i++) board.enter(1, `p${i}`, run(3, 10 + i));
  const { rows, you } = board.level(1, 'p12');
  assert.equal(rows.length, 10);
  assert.deepEqual([you.place, you.time], [13, 22]);
  assert.equal(board.level(1, 'nobody').you, null);
  assert.equal(board.run(1, 'p3').time, 13);
  assert.equal(board.run(1, 'nobody'), null);
});

test('the world table sums stars over the levels, then best times', () => {
  const board = createBoard(LEVELS, houses);
  board.enter(1, 'two', run(3, 40));
  board.enter(2, 'two', run(3, 40));
  board.enter(1, 'one', run(3, 5));
  board.enter(2, 'odd', run(3, 20));
  const world = board.world('one');
  assert.deepEqual(world.rows.map((row) => [row.name, row.stars]), [[HOUSE_NAME, 12], ['two', 6], ['one', 3], ['odd', 3]]);
  assert.equal(world.rows[1].time, 80);
  assert.equal(world.you.place, 3);
});

test('a board comes back from what it dumped, a __proto__ and all', () => {
  const board = createBoard(LEVELS, houses);
  board.enter(1, '__proto__', run(3, 9));
  const again = createBoard(LEVELS, houses, JSON.parse(JSON.stringify(board.dump())));
  again.enter(1, 'next', run(3, 9));
  assert.deepEqual(table(again), ['__proto__', 'next', HOUSE_NAME]);
});

const temp = () => join(mkdtempSync(join(tmpdir(), 'dollop-')), 'data', 'board.json');

test('the store keeps the tables whole, and sets a broken file aside', () => {
  const file = temp();
  const store = createStore(file);
  assert.deepEqual(store.load(), []);
  store.save([{ level: 1 }]);
  assert.deepEqual(store.load(), [{ level: 1 }]);
  for (const rubbish of ['{', '{"no":1}']) {
    writeFileSync(file, rubbish);
    assert.deepEqual(store.load(), []);
    assert.equal(readFileSync(`${file}.broken`, 'utf8'), rubbish);
  }
  createStore().save([1]);
  assert.deepEqual(createStore().load(), []);
  assert.throws(() => createStore(tmpdir()).load());
});

async function serve(context, file) {
  const server = createGameServer({ file });
  await new Promise((ready) => server.listen(0, ready));
  context.after(() => server.close());
  const base = `http://localhost:${server.address().port}/`;
  const ask = async (path, body) => {
    const response = await fetch(base + path, body === undefined ? {} : { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) });
    return [response.status, await response.json()];
  };
  return { ask, server };
}

test('a run sent to the server is played there; claims are not read', async (context) => {
  const file = temp();
  const { ask } = await serve(context, file);
  const sent = { level: 1, name: 'Pip', moves: HOUSE.moves, steps: HOUSE.steps, time: 1, stars: 99 };
  assert.deepEqual(await ask('api/runs', sent), [200, { time: HOUSE.time, stars: 3, kept: true, place: 2 }]);
  const [, tables] = await ask('api/tables?level=1&name=Pip');
  assert.deepEqual(tables.level.rows.map((row) => [row.name, row.time, row.house]), [[HOUSE_NAME, HOUSE.time, true], ['Pip', HOUSE.time, false]]);
  assert.equal(tables.world.rows[0].stars, 36);
  assert.equal(tables.world.you.stars, 3);
  const [, entry] = await ask('api/run?level=1&name=Pip');
  assert.deepEqual(entry.moves, HOUSE.moves);
  assert.equal((await ask(`api/run?level=1&name=${encodeURIComponent(HOUSE_NAME)}`))[0], 200);

  // The tables survive a restart.
  const after = await serve(context, file);
  assert.equal((await after.ask('api/tables?level=1&name=Pip'))[1].level.you.place, 2);
});

test('the server refuses what is not a finished run under a proper name', async (context) => {
  const { ask } = await serve(context);
  const good = { level: 1, name: 'Pip', moves: HOUSE.moves, steps: HOUSE.steps };
  const status = async (path, body) => (await ask(path, body))[0];
  assert.equal(await status('api/runs', { ...good, moves: [[0, 'left']] }), 422);
  assert.equal(await status('api/runs', { ...good, steps: 1e9 }), 422);
  assert.equal(await status('api/runs', { ...good, name: 'x'.repeat(13) }), 422);
  assert.equal(await status('api/runs', { ...good, level: 99 }), 404);
  assert.equal(await status('api/runs', 'not json'), 400);
  assert.equal(await status('api/runs', 'null'), 404);
  assert.equal(await status('api/runs', ' '.repeat(600 * 1024)), 413);
  assert.equal(await status('api/tables?level=0'), 404);
  assert.equal(await status('api/run?level=1&name=nobody'), 404);
  assert.equal(await status('api/else'), 404);
  assert.equal((await ask('api/tables?level=1'))[1].level.rows.length, 1);
});

test('many runs at once are judged in turn, and too many are turned away', async (context) => {
  const { ask } = await serve(context);
  const send = (i) => ask('api/runs', { level: 1, name: `p${i}`, moves: HOUSE.moves, steps: HOUSE.steps });
  const answers = await Promise.all(Array.from({ length: 24 }, (_, i) => send(i)));
  const counts = [200, 503].map((code) => answers.filter(([status]) => status === code).length);
  assert.equal(counts[0] + counts[1], 24);
  assert.ok(counts[0] >= 20, String(counts));
});
