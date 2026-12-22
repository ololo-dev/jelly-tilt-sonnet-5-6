// A spring cap: whatever comes down on it, or rolls into it, is thrown up. It
// gives back the speed the blob brought, and never less than its own `kick`.
import { clamp } from '../math.js';
import { centre, velocity } from '../softbody.js';
import { inBox } from './box.js';

const CAP = 0.3; // height of the cap above the ground

// Throws the underside harder than the crown, so the jelly leaves stretched.
function launch(blob, dvy) {
  const c = centre(blob);
  for (let i = 0; i < blob.n; i++) blob.vy[i] += dvy * (1 + (0.6 * (c.y - blob.y[i])) / blob.radius);
}

export default {
  place: ({ x, width, kick = 6, most = 11 }, floorAt) => ({ x, width, kick, most, y: floorAt(x + width / 2) + CAP }),
  touch(pad, world, blob) {
    if (!inBox(blob, pad.x, pad.x + pad.width, pad.y - CAP - 0.05, pad.y)) return;
    const v = velocity(blob);
    const out = clamp(-v.y, pad.kick, pad.most);
    if (v.y > out / 2) return; // already on its way up
    launch(blob, out - v.y);
    blob.airborne = 1;
    world.events.push({ type: 'bounce', x: pad.x + pad.width / 2, y: pad.y, speed: out, thing: pad.index });
  },
};
