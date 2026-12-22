// Plays every level's walkthrough under the page's rules, without a browser.
import { readFile } from 'node:fs/promises';
import { loadLevels } from './src/core/levels.js';
import { play } from './src/core/replay.js';

const read = async (name) => JSON.parse(await readFile(new URL(`levels/${name}`, import.meta.url), 'utf8'));

for (const level of await loadLevels(read)) {
  const result = play(level);
  console.log(JSON.stringify(result));
  if (!result.finished) process.exitCode = 1;
}
