// One frame of the picture for a session's world.
import { heightAt } from '../core/level.js';
import { length } from '../core/math.js';
import { centre, velocity } from '../core/softbody.js';
import { DT, chargeLevel } from '../core/world.js';
import { createCamera, enterWorld, follow, scaleOf, settle } from './camera.js';
import { drawBlob } from './draw/blob.js';
import { moodOf } from './draw/face.js';
import { drawFlag } from './draw/flag.js';
import { createGround } from './draw/ground.js';
import { drawMarkers } from './draw/markers.js';
import { drawBerry, drawGate, drawPlate, drawRock } from './draw/props.js';
import { drawBackdrop } from './draw/sky.js';
import { drawThings } from './draw/things.js';
import { drawGravity } from './draw/gravity.js';
import { createReactions, gaze, squeezed } from './living/reactions.js';
import { themeOf } from './living/regions.js';
import { createScenery } from './living/scenery.js';

export function createScene(ctx, effects) {
  let camera = createCamera();
  const reactions = createReactions();
  let level = null;
  let theme;
  let ground;
  let scenery;

  // The ground and what grows on it are prepared once for each level.
  function enter(world) {
    level = world.level;
    theme = themeOf(level);
    ground = createGround(level, world.geometry, theme);
    scenery = createScenery(level, world.geometry);
    camera = createCamera();
    reactions.reset();
  }

  function props(world, time) {
    const { line } = world.geometry;
    (level.gates ?? []).forEach((gate, i) => {
      const floor = heightAt(world.geometry, gate.plate[0]);
      drawPlate(ctx, floor, gate, world.opened.has(i));
      drawGate(ctx, line, gate, effects.state.sunk.get(i) ?? Number(world.opened.has(i)));
    });
    for (const rock of level.blocks ?? []) drawRock(ctx, rock);
    for (const berry of world.berries) if (!berry.eaten) drawBerry(ctx, berry, time);
  }

  function blobs(world, frame, { time, idle, gathering }) {
    for (const blob of world.blobs) {
      const speed = velocity(blob);
      const c = centre(blob);
      const craving = world.berries.some((b) => !b.eaten && length(b.x - c.x, b.y - c.y) < blob.radius + 0.9);
      const mood = moodOf({
        charge: chargeLevel(world),
        airborne: blob.airborne,
        speed: length(speed.x, speed.y),
        wince: effects.state.wince.get(blob.id) ?? 0,
        feeling: reactions.of(blob.id),
        squeezed: squeezed(blob, c),
        gathering,
        craving,
        idle,
        time,
        id: blob.id,
      });
      const look = gaze(c, speed, { berries: world.berries, creatures: scenery.creatures, idle, time, id: blob.id });
      drawBlob(ctx, frame, blob, { velocity: speed, mood, time: time + blob.id * 0.7, look });
    }
  }

  return {
    reset() {
      level = null;
    },
    // state: {dt, time, idle, gathering, calm}. With calm, nothing but the
    // jellies and what the rules move is animated, and the picture stays upright.
    draw(world, view, ratio, state) {
      if (world.level !== level) enter(world);
      const { calm } = state;
      const followed = world.blobs.map((blob) => ({ ...centre(blob), r: blob.radius, vx: velocity(blob).x }));
      if (world.finished) settle(camera, view, world.flag, state.dt);
      else follow(camera, view, world.geometry, followed, state.dt);
      camera.tilt = calm ? 0 : world.tilt;
      const jolt = calm ? { x: 0, y: 0 } : effects.offset();
      const shaken = { ...camera, x: camera.x + jolt.x, y: camera.y + jolt.y };
      const clock = calm ? 0 : state.time;

      reactions.update(world.blobs, effects.state.landed, state.dt);
      if (!calm && state.dt > 0) scenery.update({ blobs: followed, tilt: world.tilt, jolt: effects.state.bump, time: state.time, dt: state.dt });
      effects.state.bump = 0;

      drawBackdrop(ctx, shaken, view, ratio, clock, theme, level.lanterns);
      enterWorld(ctx, shaken, view, ratio);
      // As far from the middle of the view as the screen's corners reach.
      const reach = Math.hypot(view.width / 2, view.height * 0.6) / scaleOf(shaken, view);
      ground(ctx, { x: shaken.x, y: shaken.y, reach });
      scenery.draw(ctx, shaken.x - reach, shaken.x + reach);
      const things = { time: state.time, clock: world.steps * DT, squash: effects.state.squash };
      drawThings(ctx, world.things, 'back', things);
      props(world, clock);
      drawFlag(ctx, world.flag, clock, effects.state.reachedFor);
      blobs(world, { camera: shaken, view, ratio, geometry: world.geometry, halo: theme.halo }, state);
      enterWorld(ctx, shaken, view, ratio);
      drawThings(ctx, world.things, 'front', things);
      effects.draw(ctx);
      drawMarkers(ctx, shaken, view, ratio, world.blobs);
      if (calm) drawGravity(ctx, shaken, view, ratio, world);
    },
  };
}
