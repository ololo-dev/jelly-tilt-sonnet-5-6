// What the page is playing: which level, by hand, from its walkthrough (demo
// mode) or from someone's recorded run (watching), and what has been earned.
import { frontier, isOpen, record, starsFor } from './progress.js';
import { createRecorder } from './recording.js';
import { createReplay } from './replay.js';
import { createWorld, step } from './world.js';

// What a finished world earned, set against what was kept before.
function resultOf(world, before) {
  const { level, finishTime: time } = world;
  const run = { time, berries: world.eaten, of: world.berries.length };
  return { ...run, arrived: world.arrived, bumps: world.bumps, par: level.par, stars: starsFor(level, run), isBest: !before || time < before.best };
}

export function createSession(levels, saved = {}) {
  let kept = saved;
  let index;
  let mine; // the level the player is on, whatever is being watched
  let world;
  let result;
  let script = null; // moves played for the player
  let watching = null; // whose run they are, unless the walkthrough's
  let replay;
  let recorder; // the player's own run; null once anything else had a hand in it

  // The controls of a run from its first step.
  const rewind = () => {
    replay = script && createReplay(script);
    recorder = script ? null : createRecorder();
  };
  const open = (i, moves = null, name = null) => {
    index = i;
    script = moves;
    watching = name;
    if (name === null) mine = i;
    world = createWorld(levels[index]);
    result = null;
    rewind();
  };
  const demonstrate = () => open(index, levels[index].walkthrough);
  // Opens a level if it may be opened.
  const start = (i) => {
    const may = isOpen(levels, kept, i);
    if (may) open(i);
    return may;
  };
  const takeOver = () => {
    if (watching !== null) return;
    script = null;
    replay = null;
  };
  function finish() {
    const { id } = world.level;
    result = { ...resultOf(world, kept[id]), level: id, steps: world.steps, moves: recorder?.moves ?? null, watching };
    // Watching someone's run earns nothing.
    if (watching === null) kept = record(kept, id, result.time, result.stars);
    else result.isBest = false;
  }
  open(frontier(levels, kept));

  return {
    levels,
    get index() {
      return index;
    },
    get world() {
      return world;
    },
    get demo() {
      return replay !== null && watching === null;
    },
    get watching() {
      return watching;
    },
    get kept() {
      return kept;
    },
    // Null until the level is finished.
    get result() {
      return result;
    },
    get hasNext() {
      return watching === null && index + 1 < levels.length;
    },
    // Where the player is on the map: once a level is finished, the one it opened.
    get here() {
      if (watching !== null) return mine;
      return result && index + 1 < levels.length ? index + 1 : index;
    },
    isOpen: (i) => isOpen(levels, kept, i),
    start,
    restart: () => (watching === null ? open(index) : open(index, script, watching)),
    // Plays a recorded run in its level, whether or not the player has got there.
    watch: (i, moves, name) => open(i, moves, name),
    // Demo mode carries on into the next level.
    next() {
      const demo = replay !== null;
      const moved = watching === null && start(index + 1);
      if (moved && demo) demonstrate();
      return moved;
    },
    forget() {
      kept = {};
      open(0);
    },
    toggleDemo() {
      if (watching !== null) return;
      if (replay) takeOver();
      else demonstrate();
    },
    takeOver,
    // One fixed step. Returns the controls that were held in it.
    advance(controls) {
      const held = replay ? replay(world.steps) : controls;
      // The world goes on moving after the flag, but the run is over.
      if (!world.finished) recorder?.note(world.steps, held);
      step(world, held);
      // The level started over: so does the run, or what is playing it.
      if (world.events.some((event) => event.type === 'over')) rewind();
      if (world.finished && !result) finish();
      return held;
    },
  };
}
