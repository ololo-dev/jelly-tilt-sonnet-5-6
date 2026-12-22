// The tunes and how they follow the play, with no sound and no browser.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PHRASES, mixFor } from '../src/music/arrange.js';
import { chordOf, degreeOf, frequencyOf, midiOf, nameOf, thirdAbove } from '../src/music/notes.js';
import { BAR, describe, scoreOf } from '../src/music/score.js';
import { TUNES } from '../src/music/tunes.js';
import { REGIONS } from '../src/web/living/regions.js';

test('notes, scales and chords', () => {
  assert.equal(midiOf('A4'), 69);
  assert.equal(midiOf('Bb3'), 58);
  assert.equal(nameOf(midiOf('F#5')), 'F#5');
  assert.equal(frequencyOf(69), 440);
  assert.equal(frequencyOf(81), 880);
  const c = { tonic: 'C', mode: 'major' };
  assert.deepEqual([0, 2, 4, 7, -1].map((d) => nameOf(degreeOf(c, d, 4))), ['C4', 'E4', 'G4', 'C5', 'B3']);
  assert.equal(nameOf(thirdAbove(c, midiOf('D5'))), 'F5');
  assert.equal(thirdAbove(c, midiOf('C#4')), midiOf('E4'), 'outside the scale: a minor third');
  assert.deepEqual(Object.values(chordOf('Am', 3)).map(nameOf), ['A3', 'C4', 'E4', 'A4']);
  assert.throws(() => midiOf('H2'), /not a note/);
  assert.throws(() => chordOf('C7', 2), /not a chord/);
});

test('there is a tune for the map and one for every region, each its own', () => {
  assert.deepEqual(TUNES.map((t) => t.for).sort(), ['map', ...Object.keys(REGIONS)].sort());
  for (const tune of TUNES) if (tune.for !== 'map') assert.equal(tune.place, REGIONS[tune.for].name);
  const distinct = (of) => new Set(TUNES.map(of)).size === TUNES.length;
  assert.ok(distinct((t) => t.name) && distinct((t) => t.tempo) && distinct((t) => `${t.tonic} ${t.mode}`) && distinct((t) => t.melody.join()));
});

test('every tune is whole bars, in tune with its chords where the bar begins', () => {
  for (const tune of TUNES) {
    const { steps, voices } = scoreOf(tune);
    assert.equal(steps, tune.melody.length * BAR);
    const chords = tune.chords.split(' ');
    for (const [name, voice] of Object.entries(voices)) {
      assert.equal(voice.length, steps, `${tune.name} ${name}`);
      assert.ok(voice.some((notes) => notes.length), `${tune.name}: ${name} is silent`);
    }
    for (let bar = 0; bar < chords.length; bar++) {
      const [note] = voices.bass[bar * BAR];
      assert.equal(note.pitches[0], chordOf(chords[bar], 2)[1], `${tune.name} bar ${bar + 1}`);
    }
  }
});

test('a held note is one note, and a badly written bar is refused', () => {
  const [map] = TUNES;
  const { voices } = scoreOf(map);
  assert.deepEqual(voices.lead[0], [{ pitches: [midiOf('D4')], length: 2 }]);
  assert.deepEqual(voices.lead[1], []);
  assert.throws(() => scoreOf({ ...map, bass: '1 . .' }), /a bar of 3/);
  assert.throws(() => scoreOf({ ...map, chords: 'C' }), /a chord for every bar/);
});

test('the music: command prints a line a tune, the same every time', () => {
  const command = fileURLToPath(new URL('../music.js', import.meta.url));
  const once = execFileSync(process.execPath, [command], { encoding: 'utf8' });
  assert.equal(execFileSync(process.execPath, [command], { encoding: 'utf8' }), once);
  const lines = once.trim().split('\n').map((line) => JSON.parse(line));
  assert.deepEqual(lines, TUNES.map(describe));
  for (const line of lines) {
    assert.deepEqual(Object.keys(line), ['tune', 'for', 'tempo', 'key', 'bars', 'voices', 'notes']);
    assert.ok(line.notes > 100 && line.voices >= 4 && line.bars === 16);
  }
});

const still = { size: 1, blobs: 1, gathering: false, airborne: 0, lastBerry: false, lost: 0, done: false };

test('the music answers what happens', () => {
  const plain = mixFor(still);
  assert.deepEqual([plain.chorus, plain.shimmer, plain.glory, plain.short], [0, 0, 0, false]);
  assert.equal(mixFor({ ...still, size: 3 }).chorus, 1, 'grown: a voice joins');
  assert.equal(mixFor({ ...still, size: 5 }).drums, 1);
  const split = mixFor({ ...still, blobs: 4 });
  assert.ok(split.short && split.pad === 0, 'split: it thins');
  assert.ok(mixFor({ ...still, blobs: 4, gathering: true }).pad > 1, 'gathering: it swells');
  const up = mixFor({ ...still, airborne: 0.5 });
  assert.ok(up.shimmer === 1 && up.drums === 0);
  assert.ok(mixFor({ ...still, lastBerry: true }).glory > 0);
  const loss = mixFor({ ...still, size: 5, lost: 2 });
  assert.ok(loss.drums === 0 && loss.chorus === 0 && loss.lead < 1);
  const flag = mixFor({ ...still, blobs: 0, size: 0, done: true });
  assert.ok(flag.glory === 1 && flag.pad > 1 && !flag.short);
  assert.ok(mixFor({ map: true }).chorus > 0);
  for (const name of ['grow', 'split', 'gather', 'lastBerry', 'lost', 'finish']) assert.ok(PHRASES[name].length > 1, name);
});
