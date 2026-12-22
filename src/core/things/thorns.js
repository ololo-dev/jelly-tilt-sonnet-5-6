// A bramble: a grown blob that touches it loses one single and recoils; a
// single bursts.
import { centre, push, resize, velocity } from '../softbody.js';
import { inBox } from './box.js';

const HEIGHT = 0.46;
const RECOIL = 4.5; // m/s upwards
const SORE = 0.8; // seconds in which it cannot be pricked again

export default {
  place: ({ x, width, y }, floorAt) => ({ x, width, y: y ?? floorAt(x + width / 2) }),
  touch(patch, world, blob) {
    if (blob.sore > 0 || !inBox(blob, patch.x, patch.x + patch.width, patch.y - 0.1, patch.y + HEIGHT)) return;
    const c = centre(blob);
    world.lost++;
    if (blob.size === 1) {
      blob.gone = true;
    } else {
      resize(blob, blob.size - 1);
      blob.sore = SORE;
      blob.airborne = 1;
      push(blob, 0, RECOIL - velocity(blob).y);
    }
    world.events.push({ type: 'prick', x: c.x, y: patch.y + HEIGHT, size: blob.size, id: blob.id });
  },
};
