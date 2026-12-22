// The instruments, made of oscillators and noise. Nothing is loaded.
import { frequencyOf } from '../../music/notes.js';
import { scatter } from '../draw/paint.js';

// type and level; attack and release in seconds; `over` adds a partial that
// rings at that multiple of the pitch; `decay` lets the note die while held.
const INSTRUMENTS = {
  flute: { type: 'triangle', level: 0.2, attack: 0.035, release: 0.16 },
  pluck: { type: 'square', level: 0.075, attack: 0.005, release: 0.09, decay: 0.16, filter: 2600 },
  marimba: { type: 'sine', level: 0.24, attack: 0.004, release: 0.2, decay: 0.22, over: 4 },
  bell: { type: 'sine', level: 0.17, attack: 0.008, release: 1.1, decay: 0.7, over: 2.76 },
  harp: { type: 'triangle', level: 0.07, attack: 0.004, release: 0.25, decay: 0.2 },
  reed: { type: 'sawtooth', level: 0.028, attack: 0.02, release: 0.12, filter: 1100 },
  choir: { type: 'sawtooth', level: 0.02, attack: 0.5, release: 0.6, filter: 700 },
  bass: { type: 'triangle', level: 0.26, attack: 0.01, release: 0.08 },
  shimmer: { type: 'sine', level: 0.06, attack: 0.02, release: 0.3, over: 2 },
  chime: { type: 'sine', level: 0.3, attack: 0.004, release: 0.3, decay: 0.25, over: 3 },
};

// A second of noise, the same every time.
function noiseBuffer(ctx) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  const random = scatter(77);
  for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1;
  return buffer;
}

export function createSynth(ctx) {
  const noise = noiseBuffer(ctx);

  // Rises to `peak` and falls away to nothing, so that nothing ever clicks.
  function envelope(out, peak, at, { attack, release, decay }, length) {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(peak, at + attack);
    if (decay) gain.gain.setTargetAtTime(peak * 0.25, at + attack, decay);
    gain.gain.setTargetAtTime(0, at + Math.max(length, attack), release / 3);
    gain.connect(out);
    return gain;
  }

  function filtered(out, type, frequency) {
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.connect(out);
    return filter;
  }

  function oscillator(type, frequency, at, stop, out) {
    const node = ctx.createOscillator();
    node.type = type;
    node.frequency.setValueAtTime(frequency, at);
    node.connect(out);
    node.start(at);
    node.stop(stop);
    return node;
  }

  function burst(out, at, length, peak, type, frequency) {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.connect(filtered(envelope(out, peak, at, { attack: 0.002, release: length }, 0.002), type, frequency));
    source.start(at, (at * 7.31) % 0.5);
    source.stop(at + length * 2 + 0.05);
  }

  // A tone that slides from one pitch to another: thumps and boings.
  function slide(out, at, from, to, length, peak, type = 'sine') {
    const node = oscillator(type, from, at, at + length * 2, envelope(out, peak, at, { attack: 0.004, release: length }, length * 0.3));
    node.frequency.exponentialRampToValueAtTime(to, at + length);
  }

  const DRUMS = {
    k: (at, out, level) => slide(out, at, 130, 45, 0.16, 0.32 * level),
    s: (at, out, level) => burst(out, at, 0.12, 0.11 * level, 'bandpass', 1900),
    h: (at, out, level) => burst(out, at, 0.04, 0.06 * level, 'highpass', 6500),
  };

  return {
    noise,
    burst,
    slide,
    drum: (kind, at, out, level = 1) => DRUMS[kind](at, out, level),
    note(name, midi, at, length, out, level = 1) {
      const voice = INSTRUMENTS[name];
      const gain = envelope(voice.filter ? filtered(out, 'lowpass', voice.filter) : out, voice.level * level, at, voice, length);
      const stop = at + length + voice.release * 2;
      oscillator(voice.type, frequencyOf(midi), at, stop, gain);
      if (voice.over) oscillator('sine', frequencyOf(midi) * voice.over, at, stop, envelope(out, voice.level * level * 0.18, at, { ...voice, release: voice.release / 2 }, length / 2));
    },
  };
}
