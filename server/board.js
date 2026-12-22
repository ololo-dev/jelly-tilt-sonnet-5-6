// The tables: each name's best run of each level, and how they rank.
import { HOUSE_NAME } from '../src/core/name.js';

export const ROWS = 10;

// More stars first, then the shorter time, then the earlier run.
const better = (a, b) => b.stars - a.stars || a.time - b.time || a.at - b.at;

// The ten best rows of `entries`, and `name`'s own, wherever it stands.
function ranked(entries, name) {
  const all = entries.toSorted(better).map((entry, i) => ({ place: i + 1, name: entry.name, stars: entry.stars, time: entry.time, house: entry.name === HOUSE_NAME }));
  return { rows: all.slice(0, ROWS), you: all.find((row) => row.name === name) ?? null };
}

// `house` gives the house run of a level: {stars, time, steps, moves}.
// `saved` is what `dump` gave last time.
export function createBoard(levels, house, saved = []) {
  const tables = new Map(levels.map((level) => [level.id, new Map()]));
  for (const run of saved) tables.get(run.level)?.set(run.name, run);
  let last = Math.max(0, ...saved.map((run) => run.at));

  const entries = (id) => [{ ...house(id), name: HOUSE_NAME, at: 0 }, ...tables.get(id).values()];

  // Every name, with its stars and its best times summed over the levels.
  function totals() {
    const names = new Map();
    for (const { id } of levels) {
      for (const { name, stars, time, at } of entries(id)) {
        const sum = names.get(name) ?? { name, stars: 0, time: 0, at: 0 };
        names.set(name, { name, stars: sum.stars + stars, time: sum.time + time, at: Math.max(sum.at, at) });
      }
    }
    return [...names.values()];
  }

  return {
    level: (id, name) => ranked(entries(id), name),
    world: (name) => ranked(totals(), name),
    // The entry of one name on one level, with its recording.
    run: (id, name) => entries(id).find((entry) => entry.name === name) ?? null,
    // Keeps the run unless the name already has a better one. True if kept.
    enter(id, name, run) {
      const entry = { level: id, name, stars: run.stars, time: run.time, steps: run.steps, moves: run.moves, at: last + 1 };
      const old = tables.get(id).get(name);
      if (old && better(old, entry) < 0) return false;
      last = entry.at;
      tables.get(id).set(name, entry);
      return true;
    },
    dump: () => [...tables.values()].flatMap((table) => [...table.values()]),
  };
}
