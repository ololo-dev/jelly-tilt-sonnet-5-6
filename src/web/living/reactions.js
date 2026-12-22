// What each jelly has just been through, for its face and eyes. Worked out from
// what can be seen of it: nothing is asked of the rules.
import { clamp } from '../../core/math.js';

const LASTS = { born: 0.9, joined: 1, ate: 0.8, landed: 0.35 };

export function createReactions() {
  let seen = null; // id -> {size, feeling, left}

  return {
    reset() {
      seen = null;
    },
    // Called once a frame; `landed` holds the ids that have just hit hard.
    update(blobs, landed, dt) {
      const first = seen === null;
      const next = new Map();
      for (const { id, size } of blobs) {
        const before = seen?.get(id);
        const memory = before ?? { size, feeling: null, left: 0 };
        const feel = (feeling) => Object.assign(memory, { feeling, left: LASTS[feeling] });
        if (!before && !first) feel(size === 1 ? 'born' : 'joined');
        if (size > memory.size) feel('ate');
        else if (landed.has(id) && memory.left <= 0) feel('landed');
        else memory.left = Math.max(0, memory.left - dt);
        memory.size = size;
        next.set(id, memory);
      }
      landed.clear();
      seen = next;
    },
    of: (id) => (seen?.get(id)?.left > 0 ? seen.get(id).feeling : null),
  };
}

// Pressed thin: some part of the outline has come close to the middle.
export function squeezed(blob, centre) {
  let least = Infinity;
  for (let i = 0; i < blob.n; i++) least = Math.min(least, Math.hypot(blob.x[i] - centre.x, blob.y[i] - centre.y));
  return least < blob.radius * 0.64;
}

// Where a jelly looks, as the screen sees it (y down): at a berry close by, at a
// creature, the way it is going, or, left waiting, about.
export function gaze(centre, velocity, { berries, creatures, idle, time, id }) {
  const toward = (p) => ({ x: clamp((p.x - centre.x) / 1.2, -1, 1), y: clamp((centre.y - p.y) / 1.2, -1, 1) });
  const close = (list, reach) => list.find((p) => Math.hypot(p.x - centre.x, p.y - centre.y) < reach);
  const berry = close(berries.filter((b) => !b.eaten), 3.5);
  if (berry) return toward(berry);
  const creature = close(creatures, 3);
  if (creature) return toward({ x: creature.x, y: creature.y + creature.lift + 0.3 });
  if (idle > 2) {
    const turn = Math.floor(time / 1.3 + id * 0.7);
    return { x: [-1, 0, 1, 0.4, -0.5][turn % 5], y: [0, -0.8, 0, 0.6, -0.2][(turn + id) % 5] };
  }
  return { x: clamp(velocity.x / 3, -1, 1), y: clamp(-velocity.y / 4, -1, 1) };
}
