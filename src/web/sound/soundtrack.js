// Listens to the play and tells the music and the sounds what to do. It only
// looks: the world never hears of it.
import { mixFor } from '../../music/arrange.js';
import { centre, velocity } from '../../core/softbody.js';

const LOSS_FELT = 4; // seconds the music stays thin after a jelly is lost

const inColumn = ({ kind, x, y = 0, width, height }, c) => kind === 'wind' && c.x > x && c.x < x + width && c.y > y && c.y < y + height;

// What of the world matters to the music.
function seen(world, gathering) {
  const { blobs, berries } = world;
  const biggest = blobs.reduce((a, b) => (b.size > a.size ? b : a), blobs[0] ?? { size: 0, airborne: 0 });
  return {
    size: biggest.size,
    blobs: blobs.length,
    gathering,
    airborne: biggest.airborne,
    lastBerry: berries.length > 0 && world.eaten === berries.length,
    done: world.finished,
  };
}

export function createSoundtrack(engine) {
  let world = null;
  let lost = 0;
  let lastBerry = false;
  let starred = false;

  // Phrases for the moments the music marks.
  const MOMENTS = {
    eat: ({ size }, player) => {
      if (size === 3 || size === 5) player.phrase('grow');
    },
    split: (event, player) => player.phrase('split'),
    gather: (event, player) => player.phrase('gather'),
    finish: (event, player) => player.phrase('finish'),
    lost: (event, player) => {
      lost = LOSS_FELT;
      player.phrase('lost');
    },
  };

  function enter(next) {
    world = next;
    lost = 0;
    lastBerry = false;
    starred = false;
  }

  function moving(audio, view, dt) {
    const blobs = world.blobs.map((blob) => ({ c: centre(blob), v: velocity(blob), grounded: blob.airborne < 0.1 }));
    const speed = view.still ? 0 : Math.max(0, ...blobs.filter((b) => b.grounded).map((b) => Math.hypot(b.v.x, b.v.y)));
    const things = world.level.things ?? [];
    audio.sfx.roll(speed, !view.still && blobs.some((b) => things.some((thing) => inColumn(thing, b.c))));
    lost = Math.max(0, lost - dt);
  }

  function level(audio, view) {
    const state = seen(world, view.gathering);
    audio.player.mix(mixFor({ ...state, lost }));
    if (state.lastBerry && !lastBerry) audio.player.phrase('lastBerry');
    lastBerry = state.lastBerry;
    if (view.result && !starred) {
      starred = true;
      audio.sfx.stars(Object.values(view.result.stars));
    }
  }

  return {
    // The events of one world step.
    hear(events) {
      const { audio } = engine;
      if (!audio) return;
      for (const event of events) {
        audio.sfx.hear(event);
        MOMENTS[event.type]?.(event, audio.player);
        if (event.type === 'over') lost = LOSS_FELT;
      }
    },
    // Once a frame. view: {onMap, world, gathering, result, still, dt}; `still`
    // while nothing in the level moves.
    update(view) {
      const { audio } = engine;
      if (!audio) return;
      if (view.world !== world) enter(view.world);
      audio.player.play(view.onMap ? 'map' : world.level.region);
      if (view.onMap) {
        audio.player.mix(mixFor({ map: true }));
        audio.sfx.roll(0, false);
      } else {
        moving(audio, view, view.dt);
        level(audio, view);
      }
      if (audio.player.position) audio.sfx.key = audio.player.position.tune;
      audio.player.pump(!engine.on('music'));
    },
  };
}
