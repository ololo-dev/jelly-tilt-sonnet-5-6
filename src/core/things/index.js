// The things a level may put in the way. A level file lists them as
// {kind, place, numbers}; each kind is a rule with some of these:
//   place(def, floorAt)         where it stands
//   blow(thing, blob, dt)       a force on the blob's points
//   deck(thing, time, dt)       a moving floor for the next step
//   touch(thing, world, blob)   what meeting it does
import ferry from './ferry.js';
import spring from './spring.js';
import thorns from './thorns.js';
import wind from './wind.js';

export const KINDS = { ferry, spring, thorns, wind };

export function placeThings(defs = [], floorAt) {
  return defs.map((def, index) => ({ ...KINDS[def.kind].place(def, floorAt), kind: def.kind, index }));
}

export const kindsIn = (level) => [...new Set((level.things ?? []).map((thing) => thing.kind))];
