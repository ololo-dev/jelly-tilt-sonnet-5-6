// A recording is a walkthrough made by a player: the [step, move] pairs that
// replay.js plays. Only changes are written down, so it replays exactly.
export const MOVES = ['left', 'right', 'both', 'none', 'split', 'gather', 'release'];

// The longest run a level could take, in steps: ten minutes.
export const LONGEST = 120 * 600;

const tiltOf = ({ left, right }) => (left ? (right ? 'both' : 'left') : right ? 'right' : 'none');

export function createRecorder() {
  const moves = [];
  let tilt = 'none';
  let gather = false;
  return {
    moves,
    // Told the controls of every step, in order, before the world takes it.
    note(step, controls) {
      if (tiltOf(controls) !== tilt) {
        tilt = tiltOf(controls);
        moves.push([step, tilt]);
      }
      if (Boolean(controls.gather) !== gather) {
        gather = !gather;
        moves.push([step, gather ? 'gather' : 'release']);
      }
      if (controls.split) moves.push([step, 'split']);
    },
  };
}

// True if `moves` could be the recording of a run `steps` long.
export function isRecording(moves, steps) {
  if (!Number.isInteger(steps) || steps < 1 || steps > LONGEST) return false;
  if (!Array.isArray(moves) || moves.length > 3 * steps) return false;
  let last = 0;
  return moves.every((pair) => {
    if (!Array.isArray(pair) || pair.length !== 2) return false;
    const [step, move] = pair;
    if (!Number.isInteger(step) || step < last || step >= steps || !MOVES.includes(move)) return false;
    last = step;
    return true;
  });
}
