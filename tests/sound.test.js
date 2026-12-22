// Playing the tunes and the sounds, pause, and the first touch, on a context
// that only writes things down.
import assert from 'node:assert/strict';
import test from 'node:test';
import { mixFor } from '../src/music/arrange.js';
import { createClock } from '../src/core/clock.js';
import { createSession } from '../src/core/session.js';
import { createPause } from '../src/web/pause.js';
import { createEngine } from '../src/web/sound/engine.js';
import { createPlayer } from '../src/web/sound/player.js';
import { createSfx } from '../src/web/sound/sfx.js';
import { createSoundtrack } from '../src/web/sound/soundtrack.js';
import { createSynth } from '../src/web/sound/synth.js';
import { createStorage } from '../src/web/storage.js';
import { fakeAudio, peakOf } from './audio.js';
import { LEVELS } from './helpers.js';

function rig() {
  const fake = fakeAudio();
  const ctx = new fake.Context();
  const out = ctx.createGain();
  const synth = createSynth(ctx);
  return { ...fake, ctx, out, synth };
}
// Lets `seconds` of audio time go by, pumping as the page would.
function run(ctx, player, seconds, silent) {
  const end = ctx.currentTime + seconds;
  for (; ctx.currentTime < end; ctx.currentTime += 0.025) player.pump(silent);
}
const EIGHTH = (tempo) => 30 / tempo;

test('a tune plays in time and goes round without a seam', () => {
  const { ctx, out, synth, sources } = rig();
  const player = createPlayer(ctx, out, synth);
  player.pump();
  assert.equal(player.position, null);
  player.phrase('grow');
  player.play('downs');
  run(ctx, player, 128 * EIGHTH(116) + 1);
  assert.equal(player.position.tune.name, 'Clover Hop');
  assert.ok(player.position.step < 8, 'round the loop and on');
  const times = sources().map((s) => s.startedAt);
  const beat = EIGHTH(116);
  assert.ok(times.every((t) => Math.abs((t - 0.05) / beat - Math.round((t - 0.05) / beat)) < 1e-6 || t === 0), 'every note on the grid');
  const gaps = [...new Set(times)].sort((a, b) => a - b).map((t, i, all) => (i ? t - all[i - 1] : 0));
  assert.ok(Math.max(...gaps) < beat * 2 + 1e-6);
});

test('changes wait for the beat and the tune goes on from where it was', () => {
  const { ctx, out, synth, log } = rig();
  const player = createPlayer(ctx, out, synth);
  player.play('ember');
  run(ctx, player, 2);
  const { step, time } = player.position;
  player.mix(mixFor({ size: 6, blobs: 1, airborne: 0, done: false }));
  player.phrase('grow');
  const before = log.length;
  run(ctx, player, 1);
  assert.ok(player.position.step > step, 'it did not start over');
  assert.equal(player.position.sounding.chorus, 1);
  const changed = log.filter((n) => n.kind === 'gain').flatMap((n) => n.gain.calls).filter((c) => c.kind === 'target' && c.constant === 0.045 && c.at >= time);
  const beat = EIGHTH(102) * 2;
  assert.ok(changed.length && changed.every((c) => Math.abs((c.at - 0.05) / beat - Math.round((c.at - 0.05) / beat)) < 1e-6), 'on a beat');
  assert.ok(log.length > before);
});

test('another tune takes over on the beat; the same one is left alone', () => {
  const { ctx, out, synth, log } = rig();
  const player = createPlayer(ctx, out, synth);
  player.play('map');
  run(ctx, player, 1.5);
  const bus = log.filter((n) => n.kind === 'gain' && n.to === out)[0];
  player.play('map');
  run(ctx, player, 0.5);
  assert.equal(log.filter((n) => n.kind === 'gain' && n.to === out).length, 1);
  player.play('moon');
  run(ctx, player, 1.5);
  const [fade] = bus.gain.calls.filter((c) => c.kind === 'target' && c.to === 0);
  const next = log.filter((n) => n.kind === 'gain' && n.to === out)[1];
  assert.equal(next.gain.calls[0].at, fade.at, 'the new begins as the old lets go: no gap');
  const beats = (fade.at - 0.05) / (EIGHTH(92) * 2);
  assert.ok(Math.abs(beats - Math.round(beats)) < 1e-6);
  assert.equal(player.position.tune.name, 'Fen Lanterns');
});

test('a stopped clock stops the tune; a stall is passed over; silence keeps the place', () => {
  const { ctx, out, synth, sources } = rig();
  const player = createPlayer(ctx, out, synth);
  player.play('downs');
  run(ctx, player, 1);
  const { step } = player.position;
  const count = sources().length;
  for (let i = 0; i < 100; i++) player.pump();
  assert.deepEqual([player.position.step, sources().length], [step, count]);
  ctx.currentTime += 3;
  player.pump();
  assert.ok(sources().length - count < 30, 'no burst of the notes gone by');
  const quiet = sources().length;
  run(ctx, player, 1, true);
  assert.equal(sources().length, quiet);
  assert.notEqual(player.position.step, step);
});

test('a harder landing is louder, and crowds of them are one', () => {
  const loudness = (impact) => {
    const { ctx, out, synth, log } = rig();
    const sfx = createSfx(ctx, out, synth);
    const from = log.length;
    sfx.hear({ type: 'hit', impact });
    return Math.max(...log.slice(from).filter((n) => n.kind === 'gain').map(peakOf));
  };
  assert.ok(loudness(2) < loudness(5) && loudness(5) < loudness(9));
  const { ctx, out, synth, sources } = rig();
  const sfx = createSfx(ctx, out, synth);
  sfx.hear({ type: 'hit', impact: 4 });
  const one = sources().length;
  sfx.hear({ type: 'hit', impact: 3 });
  assert.equal(sources().length, one);
  sfx.hear({ type: 'hit', impact: 8 });
  assert.ok(sources().length > one);
});

test('every event has its sound, pitched in the key of the tune', () => {
  const { ctx, out, synth, sources } = rig();
  const sfx = createSfx(ctx, out, synth);
  sfx.key = { tonic: 'D', mode: 'dorian' };
  const events = ['eat', 'split', 'gather', 'jolt', 'lost', 'home', 'finish', 'gate', 'bounce', 'prick'];
  for (const type of events) {
    const before = sources().length;
    sfx.hear({ type, size: 3, strength: 0.8, speed: 6, impact: 3 });
    assert.ok(sources().length > before, type);
  }
  sfx.hear({ type: 'unheard-of' });
  const before = sources().length;
  sfx.stars([true, false, true]);
  const stars = sources().slice(before).filter((s) => s.kind === 'oscillator');
  assert.deepEqual([...new Set(stars.map((s) => s.startedAt))], [0.1, 1], 'one note for each star won, as it appears');
});

test('rolling follows the speed, and wind blows only in a column', () => {
  const { ctx, out, synth, log } = rig();
  const sfx = createSfx(ctx, out, synth);
  const [rolling, wind] = log.filter((n) => n.kind === 'gain' && n.gain.value === 0);
  const heard = (speed, air) => {
    sfx.roll(speed, air);
    return [rolling, wind].map((n) => n.gain.calls.at(-1).to);
  };
  assert.deepEqual(heard(0, false), [0, 0]);
  assert.ok(heard(2, false)[0] < heard(6, false)[0]);
  assert.ok(heard(2, true)[1] > 0);
});

const memory = () => {
  const kept = new Map();
  return () => ({ getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) });
};

test('nothing is made before the first touch; halted, the clock of the sound stands', () => {
  const { Context } = fakeAudio();
  const page = new EventTarget();
  const engine = createEngine({ Context, prefs: createStorage(memory()).audio, target: page });
  engine.toggle('music');
  engine.toggle('music');
  engine.halt(false);
  assert.equal(engine.audio, null);
  assert.equal(Context.made.length, 0);
  page.dispatchEvent(new Event('pointerdown'));
  page.dispatchEvent(new Event('keydown'));
  assert.equal(Context.made.length, 1);
  const [ctx] = Context.made;
  assert.equal(ctx.state, 'running');
  engine.halt(true);
  assert.equal(ctx.state, 'suspended');
  page.dispatchEvent(new Event('click'));
  assert.equal(ctx.state, 'suspended', 'a touch does not end a pause');
  engine.halt(false);
  assert.equal(ctx.state, 'running');
});

test('a browser with no sound is played in silence', () => {
  const page = new EventTarget();
  const engine = createEngine({ Context: undefined, prefs: createStorage(memory()).audio, target: page });
  page.dispatchEvent(new Event('pointerdown'));
  engine.halt(true);
  createSoundtrack(engine).hear([{ type: 'eat' }]);
  createSoundtrack(engine).update({});
  assert.equal(engine.audio, null);
});

test('music and sounds are turned off each by itself, and stay off', () => {
  const shelf = memory();
  const { Context } = fakeAudio();
  const page = new EventTarget();
  const engine = createEngine({ Context, prefs: createStorage(shelf).audio, target: page });
  page.dispatchEvent(new Event('pointerdown'));
  engine.toggle('music');
  assert.deepEqual([engine.on('music'), engine.on('sound')], [false, true]);
  assert.equal(engine.audio.buses.music.gain.calls.at(-1).to, 0);
  engine.toggle('sound');
  const again = createEngine({ Context, prefs: createStorage(shelf).audio, target: page });
  assert.deepEqual([again.on('music'), again.on('sound')], [false, false]);
  page.dispatchEvent(new Event('pointerdown'));
  assert.deepEqual([again.audio.buses.music.gain.value, again.audio.buses.sound.gain.value], [0, 0]);
});

test('the soundtrack follows the game: map, level, play, stars', () => {
  const { Context } = fakeAudio();
  const page = new EventTarget();
  const engine = createEngine({ Context, prefs: createStorage(memory()).audio, target: page });
  const soundtrack = createSoundtrack(engine);
  const session = createSession(LEVELS);
  const view = (extra) => ({ onMap: false, world: session.world, gathering: false, result: session.result, still: false, dt: 1 / 60, ...extra });
  soundtrack.hear([{ type: 'eat', size: 3 }]);
  soundtrack.update(view());
  page.dispatchEvent(new Event('pointerdown'));
  const { player } = engine.audio;
  soundtrack.update(view({ onMap: true }));
  assert.equal(player.position.tune.for, 'map');
  session.toggleDemo();
  const [ctx] = Context.made;
  const heard = new Set();
  const voices = new Set();
  while (!session.result) {
    for (let i = 0; i < 3; i++) {
      session.advance({});
      for (const event of session.world.events) heard.add(event.type);
      soundtrack.hear(session.world.events);
    }
    ctx.currentTime += 3 / 120;
    soundtrack.update(view());
    for (const [name, level] of Object.entries(player.position.sounding)) if (level > 0 && typeof level === 'number') voices.add(name);
  }
  for (let i = 0; i < 90; i++) {
    ctx.currentTime += 1 / 60;
    soundtrack.update(view());
  }
  assert.equal(player.position.tune.for, 'downs');
  assert.ok(['eat', 'jolt', 'finish'].every((type) => heard.has(type)));
  assert.ok(['chorus', 'shimmer', 'glory'].every((name) => voices.has(name)), [...voices].join());
  soundtrack.hear([{ type: 'lost', size: 1 }, { type: 'split', size: 2 }, { type: 'gather', size: 2 }, { type: 'over' }]);
  soundtrack.update(view({ still: true }));
});

test('paused or hidden the game is halted, and no time is made up after', () => {
  const page = Object.assign(new EventTarget(), { hidden: false });
  let told = 0;
  const pause = createPause(page, () => told++);
  pause.toggle();
  assert.ok(pause.paused && pause.halted);
  pause.set(true);
  assert.equal(told, 1);
  pause.toggle();
  page.hidden = true;
  page.dispatchEvent(new Event('visibilitychange'));
  assert.ok(!pause.paused && pause.halted);
  assert.equal(told, 3);
  const clock = createClock(0.01);
  clock.steps(1);
  assert.equal(clock.steps(1.1), 10);
  clock.rest();
  assert.equal(clock.steps(9), 0);
  assert.equal(clock.steps(9.05), 5);
});
