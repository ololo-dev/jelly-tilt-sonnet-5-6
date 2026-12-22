// A tune written out note by note: for every voice, what starts on each eighth.
import { chordOf, midiOf, thirdAbove } from './notes.js';
import { SHIMMER } from './tunes.js';

export const BAR = 8;

// Tokens in turn -> a list for each step of {pitches, length}. '-' lengthens
// what came before and '.' is silence; `pitches` says what a token sounds.
function written(bars, pitches) {
  const steps = bars.length * BAR;
  const voice = Array.from({ length: steps }, () => []);
  let held = null;
  bars.forEach((bar, b) => {
    const tokens = bar.split(' ');
    if (tokens.length !== BAR) throw new Error(`a bar of ${tokens.length}: ${bar}`);
    tokens.forEach((token, i) => {
      if (token === '-') {
        if (held) held.length++;
      } else if (token === '.') {
        held = null;
      } else {
        held = { pitches: pitches(token, b), length: 1 };
        voice[b * BAR + i].push(held);
      }
    });
  });
  return voice;
}

// A one-bar pattern over every chord, its notes placed in `octave`.
function patterned(pattern, chords, octave) {
  return written(chords.map(() => pattern), (token, b) => {
    const chord = chordOf(chords[b], octave);
    return token === 'x' ? [chord[1], chord[3], chord[5]] : [chord[token]];
  });
}

export function scoreOf(tune) {
  const chords = tune.chords.split(' ');
  if (chords.length !== tune.melody.length) throw new Error(`${tune.name}: a chord for every bar`);
  const lead = written(tune.melody, (token) => [midiOf(token)]);
  const voices = {
    lead,
    bass: patterned(tune.bass, chords, 2),
    pad: patterned(tune.pad, chords, 3),
    chorus: patterned(tune.chorus, chords, 4),
    drums: written(chords.map(() => tune.drums), (token) => [token]),
  };
  // A level's tune has two more, for what happens in the level.
  if (tune.for !== 'map') {
    voices.shimmer = patterned(SHIMMER, chords, 5);
    voices.glory = lead.map((notes) => notes.map(({ pitches, length }) => ({ pitches: [thirdAbove(tune, pitches[0])], length })));
  }
  return { steps: chords.length * BAR, voices };
}

export const keyOf = ({ tonic, mode }) => `${tonic} ${mode}`;

// What the `music:` command says of a tune.
export function describe(tune) {
  const { steps, voices } = scoreOf(tune);
  const notes = Object.values(voices).flat(2).reduce((sum, note) => sum + note.pitches.length, 0);
  return { tune: tune.name, for: tune.place, tempo: tune.tempo, key: keyOf(tune), bars: steps / BAR, voices: Object.keys(voices).length, notes };
}
