// Plays the tunes a little ahead of the clock of the audio context. Whatever
// changes (another tune, other voices, a phrase) takes hold on the next beat,
// and the tune goes on from where it was.
import { degreeOf } from '../../music/notes.js';
import { PHRASES, mixFor } from '../../music/arrange.js';
import { scoreOf } from '../../music/score.js';
import { TUNES } from '../../music/tunes.js';

const AHEAD = 0.2; // seconds scheduled beyond now
const SMOOTH = 0.045; // seconds a voice takes to come or go

export function createPlayer(ctx, out, synth) {
  let playing = null; // {tune, score, voices: {name: gain}, bus, step}
  let wanted = null;
  let mix = mixFor({ map: true });
  let sounding = mix;
  let time = 0; // when the next eighth begins
  let phrases = [];

  const eighth = () => 30 / playing.tune.tempo;

  function open(tune, at) {
    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0, at);
    bus.gain.linearRampToValueAtTime(1, at + 0.25);
    bus.connect(out);
    const score = scoreOf(tune);
    const voices = Object.fromEntries(Object.keys(score.voices).map((name) => {
      const gain = ctx.createGain();
      gain.gain.value = mix[name] ?? 0;
      gain.connect(bus);
      return [name, gain];
    }));
    return { tune, score, voices, bus, step: 0 };
  }

  // Takes up, on the beat at `at`, everything asked for since the last one.
  function beat(at) {
    if (wanted && wanted !== playing.tune) {
      // The old one rings out while the new one begins: no gap.
      playing.bus.gain.setTargetAtTime(0, at, 0.2);
      playing = open(wanted, at);
    }
    wanted = null;
    sounding = mix;
    for (const [name, gain] of Object.entries(playing.voices)) gain.gain.setTargetAtTime(sounding[name], at, SMOOTH);
    for (const name of phrases) phrase(name, at);
    phrases = [];
  }

  function phrase(name, at) {
    let after = 0;
    for (const [degree, length] of PHRASES[name]) {
      synth.note('chime', degreeOf(playing.tune, degree, 5), at + after * eighth(), length * eighth(), playing.bus, 0.6);
      after += length;
    }
  }

  function strike(voice, note) {
    const { tune, voices } = playing;
    if (voice === 'drums') return synth.drum(note.pitches[0], time, voices.drums);
    const short = voice === 'lead' && sounding.short;
    const length = note.length * eighth() * (short ? 0.35 : 0.92);
    const sound = { lead: tune.sounds.lead, glory: tune.sounds.lead, bass: 'bass', shimmer: 'shimmer' }[voice] ?? tune.sounds[voice];
    for (const midi of note.pitches) synth.note(sound, midi, time, length, voices[voice]);
  }

  function eighthNow() {
    const { score, step } = playing;
    for (const [voice, steps] of Object.entries(score.voices)) {
      if (sounding[voice] > 0) for (const note of steps[step]) strike(voice, note);
    }
  }

  return {
    // Asks for the tune for the map or for a region.
    play(place) {
      const tune = TUNES.find((t) => t.for === place);
      if (playing) wanted = tune;
      else {
        time = ctx.currentTime + 0.05;
        playing = open(tune, time);
      }
    },
    mix(next) {
      mix = next;
    },
    phrase(name) {
      if (playing) phrases.push(name);
    },
    // Where the music is: which tune, and the eighth that comes next.
    get position() {
      return playing && { tune: playing.tune, step: playing.step, time, sounding };
    },
    // Called often. With `silent`, the place in the tune is kept but no note made.
    pump(silent = false) {
      if (!playing) return;
      while (time < ctx.currentTime + AHEAD) {
        // After a stall, the eighths gone by are passed over, not crowded in.
        const late = time < ctx.currentTime - 0.05;
        if (playing.step % 2 === 0) beat(time);
        if (!late && !silent) eighthNow();
        time += eighth();
        playing.step = (playing.step + 1) % playing.score.steps;
      }
    },
  };
}
