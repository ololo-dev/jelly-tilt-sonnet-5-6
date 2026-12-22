# The music of Dollop and the Tipping Hills

Four tunes written for this game, in code: `src/music/tunes.js`. Each is sixteen bars of 4/4
and loops without a seam: the eighth after the last is the first, on the same clock.
`node music.js` (the `music:` command) prints them:

```json
{"tune":"The Unrolled Chart","for":"map","tempo":92,"key":"G major","bars":16,"voices":5,"notes":353}
{"tune":"Clover Hop","for":"Clover Downs","tempo":116,"key":"C major","bars":16,"voices":7,"notes":688}
{"tune":"The Amber Reel","for":"Emberwood","tempo":102,"key":"D dorian","bars":16,"voices":7,"notes":522}
{"tune":"Fen Lanterns","for":"Moonfen","tempo":78,"key":"E minor","bars":16,"voices":7,"notes":322}
```

## The Unrolled Chart: the map

G major, 92 beats a minute, 16 bars, 5 voices, 353 notes. An unhurried walking air: rising fourths and long held tops, over a harp that rocks on the chord.

Voices: lead, flute (soft triangle); bass, triangle; pad, reed organ; chorus (arpeggio), harp; drums.

Chords: G D Em C \| G D C D \| Em C G D \| C D G G

The melody, first eight bars (eighth notes; `-` holds the note before, `.` rests):

```text
bar 1  G   | D4  -   G4  A4  B4  -   D5  -  
bar 2  D   | A4  -   -   F#4 A4  -   -   .  
bar 3  Em  | G4  -   B4  C5  B4  -   G4  -  
bar 4  C   | E4  -   G4  A4  G4  -   -   .  
bar 5  G   | D4  -   G4  A4  B4  -   D5  -  
bar 6  D   | F#5 -   E5  D5  A4  -   -   .  
bar 7  C   | E5  -   D5  C5  G4  -   C5  -  
bar 8  D   | D5  -   -   -   .   .   D4  E4 
```

## Clover Hop: Clover Downs

C major, 116 beats a minute, 16 bars, 7 voices, 688 notes. Bright and bouncing: short skips up the C chord, offbeat reed chords, a busy brush.

Voices: lead, plucked square; bass, triangle; pad, reed organ; chorus (arpeggio), harp; drums; shimmer, high sine; glory, the melody a third higher.

Chords: C C F G \| C Am Dm G \| F G Em Am \| F G C C

The melody, first eight bars (eighth notes; `-` holds the note before, `.` rests):

```text
bar 1  C   | E5  G5  .   E5  C5  .   G4  .  
bar 2  C   | E5  G5  .   A5  G5  -   -   .  
bar 3  F   | F5  A5  .   F5  C5  .   A4  .  
bar 4  G   | G4  B4  D5  F5  E5  D5  -   .  
bar 5  C   | E5  G5  .   E5  C5  .   G4  .  
bar 6  Am  | A4  C5  .   E5  A5  -   G5  E5 
bar 7  Dm  | F5  .   E5  D5  A4  .   D5  .  
bar 8  G   | G5  -   F5  D5  B4  -   .   .  
```

## The Amber Reel: Emberwood

D dorian, 102 beats a minute, 16 bars, 7 voices, 522 notes. A swaying reel in 3+3+2: the melody steps in long–long–short and leans on the raised sixth (B) of D dorian.

Voices: lead, marimba; bass, triangle; pad, reed organ; chorus (arpeggio), flute (soft triangle); drums; shimmer, high sine; glory, the melody a third higher.

Chords: Dm G Dm G \| F C Am Am \| F G Dm Dm \| C C Dm Dm

The melody, first eight bars (eighth notes; `-` holds the note before, `.` rests):

```text
bar 1  Dm  | D4  -   -   F4  -   -   A4  -  
bar 2  G   | B4  -   -   A4  -   -   G4  -  
bar 3  Dm  | F4  -   E4  D4  -   -   A3  -  
bar 4  G   | B3  -   D4  -   G4  -   .   .  
bar 5  F   | C5  -   -   A4  -   -   F4  -  
bar 6  C   | G4  -   -   E4  -   -   C4  -  
bar 7  Am  | E4  -   A4  -   C5  -   B4  -  
bar 8  Am  | A4  -   -   -   .   .   .   .  
```

## Fen Lanterns: Moonfen

E minor, 78 beats a minute, 16 bars, 7 voices, 322 notes. Slow and wide: a bell sings long leaps over a held choir, with a leading-note D# at each half close.

Voices: lead, bell; bass, triangle; pad, low choir; chorus (arpeggio), harp; drums; shimmer, high sine; glory, the melody a third higher.

Chords: Em C G D \| Em C Am B \| G D Em C \| Am B Em Em

The melody, first eight bars (eighth notes; `-` holds the note before, `.` rests):

```text
bar 1  Em  | B4  -   -   -   E5  -   G5  -  
bar 2  C   | E5  -   -   -   -   -   C5  -  
bar 3  G   | D5  -   -   -   B4  -   G4  -  
bar 4  D   | A4  -   -   -   -   -   .   .  
bar 5  Em  | B4  -   -   -   E5  -   B5  -  
bar 6  C   | G5  -   -   -   E5  -   C5  -  
bar 7  Am  | A4  -   C5  -   E5  -   A5  -  
bar 8  B   | F#5 -   -   -   D#5 -   .   .  
```

## What in the play changes it, and how

The rules are `src/music/arrange.js`. A change of voices, a phrase or another tune is held
until the next beat of the tune that is playing, and the tune carries on from the eighth it
was on; voices fade in and out over a few hundredths of a second, so nothing clicks. In the
map's tune nothing changes: it plays lead, bass, pad, a soft chorus and drums.

| in the play                  | in the music                                                                 | phrase (scale degrees, on a high chime) |
|------------------------------|------------------------------------------------------------------------------|------------------------------------------|
| plain: one small jelly       | lead, bass, pad, drums                                                        |                                          |
| grows to size 3              | the chorus joins                                                              | 1 5, again at size 5                     |
| grows to size 5              | the drums come forward                                                        |                                          |
| split into two or more       | it thins: pad and chorus leave, bass softens, the melody is plucked short     | 8 5 3 1                                  |
| gathering (held)             | it swells: a fuller pad, the chorus back, the melody long again               | 1 3 5 8 as each pair joins               |
| in the air for 0.3 s or more | the drums drop out, the bass steps back, the shimmer comes in                 |                                          |
| the last berry eaten         | the glory voice, a third above the melody, joins and stays                    | 5 5 8 10                                 |
| a jelly lost                 | for 4 s only lead (softer), bass and what the air adds                        | 5 3 2 1, falling                         |
| the flag, everyone home      | everything at once: pad swelled, chorus, drums and glory                      | 1 3 5 8 5 8                              |

A level of another region brings its own tune in on the next beat while the old one rings
out; a level of the same region, or starting a level again, leaves the tune playing.
Pause, and a hidden page, suspend the audio clock, so the tune goes on from the same moment.

## The sounds

`src/web/sound/sfx.js`. The pitched ones take their notes from the key of the tune playing.

| happening     | sound                                                        |
|---------------|--------------------------------------------------------------|
| rolling       | a low rush, louder and brighter with speed; none in the air  |
| landing       | a thud, louder the harder it lands                           |
| bump          | a deep thump, stronger the longer the bump was held        |
| a berry       | two chimes, higher the bigger the jelly has grown            |
| split         | a burst, then notes scattering downwards                     |
| gather        | notes climbing                                               |
| a jelly lost  | four notes falling                                           |
| home, the flag| a rising chord                                               |
| each star     | its own note of the key chord, as the star appears           |
| the new things| a boing (toadstool), a rush of air (wind), a prick (bramble), a grinding (gate) |

Music and sounds are each turned off by their own button, on the map and in a level; the
choices are kept in the browser. Nothing sounds before the first touch or key.
