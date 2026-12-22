// A walkthrough is a list of [step, move] pairs. 'left', 'right', 'both' and
// 'none' set the tilt controls from that step on ('both' charges a bump, and
// changing away from it lets go). 'split' presses split for one step; 'gather'
// starts holding gather and 'release' lets it go.
import { countStars, starsFor } from './progress.js';
import { kindsIn } from './things/index.js';
import { createWorld, step, timeOf } from './world.js';

export const HOLDS = {
  none: { left: false, right: false },
  left: { left: true, right: false },
  right: { left: false, right: true },
  both: { left: true, right: true },
};

export function createReplay(moves) {
  let next = 0;
  let tilt = HOLDS.none;
  let gather = false;
  // Must be asked once per step, in order.
  return (stepIndex) => {
    let split = false;
    while (next < moves.length && moves[next][0] <= stepIndex) {
      const move = moves[next++][1];
      if (move === 'split') split = true;
      else if (move === 'gather' || move === 'release') gather = move === 'gather';
      else tilt = HOLDS[move];
    }
    return { ...tilt, split, gather };
  };
}

export function play(level, maxSteps = 120 * 180) {
  const world = createWorld(level);
  const controls = createReplay(level.walkthrough);
  while (!world.finished && world.steps < maxSteps) step(world, controls(world.steps));
  const run = { time: timeOf(world), berries: world.eaten, of: world.berries.length };
  return {
    level: level.id,
    name: level.name,
    finished: world.finished,
    time: Math.round(run.time * 1000) / 1000,
    bumps: world.bumps,
    berries: run.berries,
    of: run.of,
    arrived: world.arrived,
    things: kindsIn(level),
    stars: world.finished ? countStars(starsFor(level, run)) : 0,
  };
}
