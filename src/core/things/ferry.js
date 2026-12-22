// A plank that travels to and fro, resting at each end, and carries whatever
// stands on it. `from` and `to` are where the left end of its deck goes. Only
// what comes from above is held up, so nothing is ever crushed under it.
import { length } from '../math.js';

const LIP = 0.06; // a resting jelly stays on; a full tilt rolls it off
const CATCH = 0.2;

const smooth = (u) => u * u * (3 - 2 * u);

// How far along the way it is at `time`: 0 at `from`, 1 at `to`.
export function progress({ travel, wait, offset }, time) {
  const leg = travel + wait;
  const t = (time + offset) % (2 * leg);
  const u = t < leg ? Math.max(0, t - wait) / travel : 1 - Math.max(0, t - leg - wait) / travel;
  return smooth(u);
}

export function deckAt(ferry, time) {
  const u = progress(ferry, time);
  const { from, to } = ferry;
  return { x: from[0] + (to[0] - from[0]) * u, y: from[1] + (to[1] - from[1]) * u };
}

// Height and normal of the deck's top at x: flat, with a small lip at each end.
export function surfaceAt({ x, y, width }, at) {
  const near = Math.min(at - x, x + width - at);
  if (near >= CATCH) return { y, nx: 0, ny: 1 };
  const slope = (LIP / CATCH) * (at - x < width / 2 ? 1 : -1);
  const size = length(slope, 1);
  return { y: y + LIP * (1 - near / CATCH), nx: slope / size, ny: 1 / size };
}

export default {
  place: ({ from, to, width, travel = 3, wait = 2, offset = 0 }) => ({ from, to, width, travel, wait, offset }),
  deck(ferry, time, dt) {
    const now = deckAt(ferry, time);
    const before = deckAt(ferry, time - dt);
    return { ...now, width: ferry.width, vx: (now.x - before.x) / dt, vy: (now.y - before.y) / dt };
  },
};
