// Plays a recording under the very rules the page uses, and says what it earned.
import { countStars, starsFor } from '../src/core/progress.js';
import { isRecording } from '../src/core/recording.js';
import { createReplay } from '../src/core/replay.js';
import { createWorld, step } from '../src/core/world.js';

const SLICE = 1200; // steps played before others get a turn

const breathe = () => new Promise((resume) => setImmediate(resume));

// {time, stars, steps} of a run that reaches the flag, or null: not a
// recording, too long to be played at all, or it never finishes.
export async function judge(level, moves, steps) {
  if (!isRecording(moves, steps)) return null;
  const world = createWorld(level);
  const controls = createReplay(moves);
  while (!world.finished && world.steps < steps) {
    step(world, controls(world.steps));
    if (world.events.some((event) => event.type === 'over')) return null;
    if (world.steps % SLICE === 0) await breathe();
  }
  if (!world.finished) return null;
  const run = { time: world.finishTime, berries: world.eaten, of: world.berries.length };
  return { time: run.time, stars: countStars(starsFor(level, run)), steps: world.steps };
}
