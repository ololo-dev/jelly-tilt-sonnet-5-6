// How the music follows the play: how loud each voice should be, and the short
// phrases played for a moment. Nothing here makes a sound.

const PLAIN = { lead: 1, bass: 1, pad: 1, chorus: 0, drums: 0.8, shimmer: 0, glory: 0, short: false };

// Each rule lays its changes over those before it.
const RULES = [
  // Grown: another voice joins.
  [(s) => s.size >= 3, { chorus: 1 }],
  [(s) => s.size >= 5, { drums: 1 }],
  // Split: the tune thins and the melody is plucked short.
  [(s) => s.blobs >= 2, { pad: 0, chorus: 0, bass: 0.6, short: true }],
  // Gathering: it swells again.
  [(s) => s.gathering, { pad: 1.5, chorus: 0.8, short: false }],
  // In the air: the ground drops away and a shimmer takes over.
  [(s) => s.airborne > 0.3, { drums: 0, bass: 0.35, shimmer: 1 }],
  // Every berry eaten: a second melody above the first, to the end.
  [(s) => s.lastBerry, { glory: 0.8 }],
  // A jelly just lost: little is left.
  [(s) => s.lost > 0, { lead: 0.5, pad: 0, chorus: 0, drums: 0, glory: 0 }],
  // The flag: everyone.
  [(s) => s.done, { lead: 1, bass: 1, pad: 1.4, chorus: 1, drums: 1, shimmer: 0, glory: 1, short: false }],
];

// state: {map, size, blobs, gathering, airborne, lastBerry, lost, done}
export function mixFor(state) {
  if (state.map) return { ...PLAIN, chorus: 0.6, drums: 0.5 };
  return Object.assign({ ...PLAIN }, ...RULES.filter(([when]) => when(state)).map(([, change]) => change));
}

// Phrases, as [scale degree, length in eighths] from the tonic.
export const PHRASES = {
  grow: [[0, 1], [4, 2]],
  split: [[7, 1], [4, 1], [2, 1], [0, 1]],
  gather: [[0, 1], [2, 1], [4, 1], [7, 2]],
  lastBerry: [[4, 1], [4, 1], [7, 1], [9, 3]],
  lost: [[4, 2], [2, 2], [1, 2], [0, 3]],
  finish: [[0, 1], [2, 1], [4, 1], [7, 2], [4, 1], [7, 4]],
};
