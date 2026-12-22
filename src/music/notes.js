// Pitches, scales and chords. Notes are MIDI numbers: 60 is C4, a semitone each.
const LETTERS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const MODES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
};

const pitchClass = (letter, accidental = '') => LETTERS[letter] + (accidental === '#' ? 1 : 0) - (accidental === 'b' ? 1 : 0);

// 'F#4' -> 66
export function midiOf(name) {
  const match = /^([A-G])([#b]?)(\d)$/.exec(name);
  if (!match) throw new Error(`not a note: ${name}`);
  return 12 * (Number(match[3]) + 1) + pitchClass(match[1], match[2]);
}

export const nameOf = (midi) => `${NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;

export const frequencyOf = (midi) => 440 * 2 ** ((midi - 69) / 12);

// The note `degree` steps of the scale above the tonic in `octave`; degree 7 is
// the tonic an octave up.
export function degreeOf({ tonic, mode }, degree, octave) {
  const steps = MODES[mode];
  return 12 * (octave + 1 + Math.floor(degree / 7)) + pitchClass(tonic[0], tonic[1]) + steps[((degree % 7) + 7) % 7];
}

// Two scale steps above a note; a note from outside the scale gets a minor third.
export function thirdAbove(key, midi) {
  for (let degree = -7; degree < 56; degree++) {
    if (degreeOf(key, degree, 0) === midi) return degreeOf(key, degree + 2, 0);
  }
  return midi + 3;
}

// 'Am' in `octave` -> its root, third, fifth and octave.
export function chordOf(symbol, octave) {
  const match = /^([A-G])([#b]?)(m?)$/.exec(symbol);
  if (!match) throw new Error(`not a chord: ${symbol}`);
  const root = 12 * (octave + 1) + pitchClass(match[1], match[2]);
  return { 1: root, 3: root + (match[3] ? 3 : 4), 5: root + 7, 8: root + 12 };
}
