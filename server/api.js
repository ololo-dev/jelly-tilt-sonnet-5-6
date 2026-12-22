// The leaderboard over HTTP:
//   GET  api/tables?level=3&name=Pip   the level's table and the world's
//   GET  api/run?level=3&name=Pip      one entry with its recording
//   POST api/runs {level, name, steps, moves}   a run, judged before it is entered
// A sender's own idea of its time and stars is never read.
import { readFile } from 'node:fs/promises';
import { loadLevels } from '../src/core/levels.js';
import { nameFault } from '../src/core/name.js';
import { play } from '../src/core/replay.js';
import { DT } from '../src/core/world.js';
import { createBoard } from './board.js';
import { judge } from './judge.js';
import { createStore } from './store.js';

const LARGEST = 512 * 1024; // bytes of a submitted run
const WAITING = 20; // runs queued for judging

const readLevel = async (name) => JSON.parse(await readFile(new URL(`../levels/${name}`, import.meta.url), 'utf8'));

// The walkthrough of a level as a table entry, its time to the exact step.
export function houseRun(level) {
  const { time, stars } = play(level);
  const steps = Math.round(time / DT);
  // Only what was played: a move noted at the very end is left out.
  return { time: steps * DT, stars, steps, moves: level.walkthrough.filter(([step]) => step < steps) };
}

class Refusal extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function bodyOf(request) {
  const parts = [];
  let size = 0;
  // What is too long is read to its end but not kept, so the answer arrives.
  for await (const part of request) {
    size += part.length;
    if (size <= LARGEST) parts.push(part);
    else if (size > 8 * LARGEST) break;
  }
  if (size > LARGEST) throw new Refusal(413, 'That run is too long to be played.');
  try {
    return JSON.parse(Buffer.concat(parts).toString('utf8'));
  } catch {
    throw new Refusal(400, 'That is not a run.');
  }
}

export function createApi({ file } = {}) {
  const store = createStore(file);
  const house = new Map();
  let queue = Promise.resolve();
  let waiting = 0;

  const ready = loadLevels(readLevel).then((levels) => {
    const houseOf = (id) => house.get(id) ?? house.set(id, houseRun(levels[id - 1])).get(id);
    return { levels, board: createBoard(levels, houseOf, store.load()) };
  });

  const levelOf = (levels, id) => {
    const level = levels[Number(id) - 1];
    if (!level) throw new Refusal(404, 'There is no such level.');
    return level;
  };

  async function enter(levels, board, { level: id, name, moves, steps } = {}) {
    const level = levelOf(levels, id);
    const fault = nameFault(name);
    if (fault) throw new Refusal(422, fault);
    if (waiting >= WAITING) throw new Refusal(503, 'Too many runs at once.');
    waiting++;
    // One run is judged at a time.
    const turn = queue.then(() => judge(level, moves, steps));
    queue = turn.catch(() => {});
    const run = await turn.finally(() => waiting--);
    if (!run) throw new Refusal(422, 'That recording does not reach the flag.');
    const kept = board.enter(level.id, name, { ...run, moves });
    if (kept) store.save(board.dump());
    return { time: run.time, stars: run.stars, kept, place: board.level(level.id, name).you.place };
  }

  async function answer(request) {
    const { pathname, searchParams } = new URL(request.url, 'http://x');
    const { levels, board } = await ready;
    const route = `${request.method} ${pathname}`;
    if (route === 'POST /api/runs') return enter(levels, board, (await bodyOf(request)) ?? undefined);
    const name = searchParams.get('name');
    if (route === 'GET /api/tables') {
      const { id } = levelOf(levels, searchParams.get('level'));
      return { level: board.level(id, name), world: board.world(name) };
    }
    const run = route === 'GET /api/run' && board.run(levelOf(levels, searchParams.get('level')).id, name);
    if (!run) throw new Refusal(404, 'There is no such thing here.');
    return { name: run.name, time: run.time, stars: run.stars, moves: run.moves };
  }

  return async function handle(request, response) {
    let status = 200;
    let body;
    try {
      body = await answer(request);
    } catch (error) {
      status = error.status ?? 500;
      body = { error: error.status ? error.message : 'The tables are in a muddle.' };
      if (!error.status) console.error(error);
    }
    response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }).end(JSON.stringify(body));
  };
}
