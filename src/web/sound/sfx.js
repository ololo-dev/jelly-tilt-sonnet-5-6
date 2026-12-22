// A sound for everything that happens. The pitched ones take their notes from
// the key of the tune that is playing, so they sit with it.
import { degreeOf } from '../../music/notes.js';
import { clamp } from '../../core/math.js';

export function createSfx(ctx, out, synth) {
  let key = { tonic: 'C', mode: 'major' };

  // Scale degrees, one after another, `gap` seconds apart.
  function run(degrees, octave, { at = ctx.currentTime, gap = 0.07, length = 0.09, level = 1, name = 'chime' } = {}) {
    degrees.forEach((degree, i) => synth.note(name, degreeOf(key, degree, octave), at + i * gap, length, out, level));
  }
  const now = () => ctx.currentTime;

  // A noise that goes on, its loudness and colour set every frame.
  function steady(type, frequency) {
    const source = ctx.createBufferSource();
    source.buffer = synth.noise;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    source.start();
    return (level, colour) => {
      gain.gain.setTargetAtTime(level, now(), 0.06);
      filter.frequency.setTargetAtTime(colour, now(), 0.06);
    };
  }

  const rolling = steady('lowpass', 200);
  const blowing = steady('bandpass', 600);

  let last = { at: -1, force: 0 };

  const EVENTS = {
    eat: ({ size }) => run([size, size + 4], 5, { gap: 0.06, level: 0.8 }),
    split: ({ size }) => {
      synth.burst(out, now(), 0.18, 0.2, 'bandpass', 900);
      run([7, 4, 2, 0].slice(0, Math.max(2, size)), 5, { gap: 0.045, level: 0.6 });
    },
    gather: ({ size }) => run([0, 2, 4, 7].slice(0, clamp(size, 2, 4)), 4, { gap: 0.06, level: 0.7 }),
    jolt: ({ strength }) => {
      synth.slide(out, now(), 90 + strength * 60, 38, 0.22, 0.3 + strength * 0.3);
      synth.burst(out, now(), 0.14, 0.12 * strength, 'lowpass', 700);
    },
    // Louder the harder it lands.
    hit: ({ impact }) => {
      const force = clamp((impact - 1) / 8, 0.05, 1);
      // Many jellies landing together are one sound, unless a harder one follows.
      if (now() - last.at < 0.09 && force <= last.force) return;
      last = { at: now(), force };
      synth.slide(out, now(), 150 + force * 60, 60, 0.1, 0.55 * force);
      synth.burst(out, now(), 0.07, 0.22 * force, 'lowpass', 900);
    },
    lost: () => run([4, 2, 0, -3], 4, { gap: 0.13, length: 0.2, level: 0.9 }),
    home: ({ size }) => run([0, 4, 7, 9].slice(0, clamp(size, 2, 4)), 5, { gap: 0.08, level: 0.7 }),
    finish: () => run([0, 2, 4, 7], 4, { gap: 0.1, length: 0.4 }),
    gate: () => {
      synth.slide(out, now(), 80, 40, 0.5, 0.35, 'triangle');
      synth.burst(out, now(), 0.5, 0.1, 'lowpass', 400);
    },
    bounce: ({ speed }) => synth.slide(out, now(), 140, 300 + clamp(speed, 0, 12) * 30, 0.2, 0.3),
    prick: () => {
      synth.burst(out, now(), 0.05, 0.3, 'highpass', 3000);
      synth.slide(out, now(), 900, 250, 0.14, 0.16, 'square');
    },
  };

  return {
    set key(tune) {
      key = tune;
    },
    hear(event) {
      EVENTS[event.type]?.(event);
    },
    // A note of its own for each star won, as each one pops in.
    stars(won) {
      won.forEach((got, i) => {
        if (got) synth.note('chime', degreeOf(key, [0, 2, 4][i], 6), now() + 0.1 + i * 0.45, 0.3, out, 0.9);
      });
    },
    // `speed` of the fastest jelly on the ground; `wind`: is one in a column of air.
    roll(speed, wind) {
      const pace = clamp(speed / 7, 0, 1);
      rolling(pace * pace * 0.35 + pace * 0.05, 150 + pace * 650);
      blowing(wind ? 0.09 : 0, 500 + Math.sin(now() * 3) * 150);
    },
  };
}
