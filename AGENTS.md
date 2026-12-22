# Dollop and the Tipping Hills

A browser game where you never touch the hero. **Dollop**, a raspberry jelly, rests in
the hills; you tilt the whole world to roll it and bump the world to make it jump. It eats
berries and grows, bursts into little jellies to get through tight places, and gathers
itself again.

## Commands

```text
run: npm start
test: npm test
play: node play.js
music: node music.js
coverage: npm run coverage
```

`npm start` serves the game and its leaderboard on http://localhost:8642 (set `PORT` to
change it). The tables are kept in `data/board.json` (set `BOARD_FILE` to change it).
`node play.js` plays every level's walkthrough with no browser and prints one line of JSON each:
`level`, `name`, `finished`, `time`, `bumps`, `berries`, `of`, `arrived`, `things`, `stars`.

## Controls

| action        | keyboard                       | touch                               |
|---------------|--------------------------------|-------------------------------------|
| tilt          | ← → or A D (hold)              | the two round corner buttons        |
| bump          | hold both, let go              | hold both, let go                   |
| split         | S, ↓ or Space                  | tap ✹ Split                         |
| gather        | hold W, ↑ or G                 | hold ◎ Gather                       |
| start again   | R                              | ↻ button                            |
| demo mode     | P (any control stops)          | ▶ button                            |
| pause         | Esc                            | the pause button; ▶ Go on           |
| music, sounds | their buttons                  | the same, on the map and in a level |
| next level    | Enter (after finishing)        | Next on the finish card             |
| the map       | M                              | the map button, or Map on the card  |
| choose a level| arrows, then Enter             | tap it on the map                   |
| the tables    | the Tables button              | the same, on the map and the card   |
| less motion   | the Calm button                | the ≈ button, in a level and on the map |
| watch a run   | ▶ beside an entry              | the same; tap the banner to stop    |

## The world

The game opens on the map: twelve levels on an island, joined by a path, each with a little
landmark of its idea. Stepping stones mark the way travelled; what is not reached is grey,
clouded and locked. A level opens when the one before it is finished. The map snakes on a
wide screen, climbs and scrolls on an upright phone, and runs along a strip on a sideways one.

| star | earned by                              |
|------|----------------------------------------|
| 1    | finishing the level                    |
| 2    | eating every berry in it               |
| 3    | finishing within the level's `par`     |

Stars add up over runs and the best time is kept, in the browser's `localStorage`. A run in
demo mode counts too, so the whole world can be looked over hands off. *Forget all…* on the
map erases the record, after asking.

## The living world

Twelve levels, three regions of four, told apart by ground, sky, light and what lives there.
None of it is in the rules: `src/core` does not know that a plant or a creature exists.

| region       | levels | plants                             | shy · curious · busy      |
|--------------|--------|------------------------------------|---------------------------|
| Clover Downs | 1–4    | grass, daisy, bluebell             | puffkin · gawp · trundle  |
| Emberwood    | 5–8    | grass, fern, aster, seed heads     | nib · hoot · rollo        |
| Moonfen      | 9–12   | grass, lamp bloom, cattail, frond  | glim · moth · bogle       |

- **Plants** are grown from a level by a seeded rule, clear of things, pits, gates, berries
  and the flag, so a level looks the same on every visit and nothing that acts on a blob
  looks like decoration. They hang the way gravity pulls, bend as a blob passes and shake
  at a bump. Vines hang under rock and over ledges.
- **Creatures** are placed by the level file. A shy one flees or goes to ground, a curious
  one watches and follows at a distance, a busy one carries on. Tilted, some slide and some
  cling; at a bump they jump or take off. Blobs pass through them.
- **The jellies** show what happens to them (eating, landing, splitting, gathering, being
  squeezed, flying, waiting) and look at berries and creatures; singles differ.
- **Less motion** follows the device's `prefers-reduced-motion` until the player presses
  Calm, and that choice is kept. Plants, creatures and the backdrop keep still, nothing
  shakes, the level is drawn upright, and a dial and an arrow under each jelly show which
  way gravity pulls.

## Music and sound

Four tunes written in code, one for the map and one for each region, and a sound for
everything that happens; `docs/music/notes.md` writes them down. `node music.js` prints one
line of JSON a tune: `tune`, `for`, `tempo`, `key`, `bars`, `voices`, `notes`.

- **Follows the play.** Voices join and leave and short phrases are played as a jelly grows,
  splits, gathers, flies, takes the last berry, is lost or reaches the flag. Every change
  waits for the next beat; the tune goes on from where it was. The rules are
  `src/music/arrange.js`; `src/core` knows nothing of any of it.
- **First touch.** The audio context is made at the first touch or key, never before.
- **Pause** (Esc, or the button) and a hidden page stop the world's clock and suspend the
  audio clock, so both go on from the same moment.
- **Quiet.** Music and sounds are turned off separately and the choices are kept.

## The leaderboard

A table for every level (ten best runs, one a name: more stars, then the shorter time, then
the earlier run) and one for the world (more stars over all levels, then the shorter sum of
those runs' times). Every level's table starts with the house run of *Aunt Nettle*: the
walkthrough. A name (1 to 12 characters) is asked for after the first finish, kept on the
device, and can be changed from the tables.

A run is sent as its recording: the walkthrough format, each change of the controls at its
step. The server plays it with `world.step` and enters the time and stars it gets; anything
else the sender says is not read. A recording that does not reach the flag, or is longer
than ten minutes, is not entered. Only runs played entirely by hand are sent: a run the demo
had any part in is not ranked, and watching a run earns nothing. There are no accounts: two
people using one name share its row. A run finished while the server is out of reach can be
sent again from its card, and is not kept after that.

| request                      | answer                                              |
|------------------------------|-----------------------------------------------------|
| `GET /api/tables?level&name` | the level's table and the world's, and your places  |
| `GET /api/run?level&name`    | one entry with its recording                        |
| `POST /api/runs`             | `{level, name, steps, moves}`: judged, then entered |

## The rules of the jelly

- A blob of size n has n times the body of a single: √n m across, n kg.
- Eating a berry adds one. Split bursts every blob into singles. While gather is held,
  blobs that touch join and their sizes add up (if there is room for the bigger body).
- From size 3 a blob has a firm core, so it cannot be pressed through a 1.3 m passage.
- A blob within 1 m of the flag goes home. One that falls 10 m below the lowest ground is
  lost. The level is finished when no blob is left and at least one went home; if none
  did, the level starts over.

## Things in the way

| kind     | level | the rule                                                                        |
|----------|-------|---------------------------------------------------------------------------------|
| `spring` | 3     | throws up what comes down on it, with the speed it came and at least `kick`      |
| `wind`   | 4     | pushes on a jelly's outline: the force goes as √size, so a single flies and a heavy one bobs |
| `thorns` | 5     | a grown jelly loses one single and recoils; a single bursts                     |
| `ferry`  | 6     | a plank to and fro, or up and down; grips while the world is level, lets go as it tilts; holds only what lands from above, so nothing is crushed |

Each is a module in `src/core/things/` with its drawing in `src/web/draw/things.js` and a
mark on the level's strip map in `src/web/hud.js`. A new place for one is one more entry in a level file.

## Levels are data

`levels/index.json` lists the level files in playing order; adding a level means adding a
file and its name there. A level file holds:

| key           | meaning                                                                    |
|---------------|----------------------------------------------------------------------------|
| `name`      | shown name                                                                 |
| `region`    | `downs`, `ember` or `moon`: its look, plants and creatures                 |
| `creatures` | `[kind, x]` pairs: who lives where                                         |
| `lanterns`  | `true` to float paper lanterns over the level                              |
| `landmark`    | its picture on the world map, from `src/web/map/landmarks.js`              |
| `par`         | seconds for the third star (the walkthroughs' time, a quarter more)        |
| `ground`      | the ground line, left to right; solid underneath, walls at both ends       |
| `start`,`flag`| x positions on the ground                                                  |
| `berries`     | x (half a metre above the ground) or `[x, y]`                              |
| `blocks`      | solid rock polygons, for roofs and squeezes                                |
| `pits`        | `[from, to]` x ranges cut out of the ground                                |
| `gates`       | `{x, width, height, weight, plate: [from, to]}`: one blob of `weight` on the plate opens it |
| `things`      | `{kind, ...}` as below; positions in metres                                |
| `walkthrough` | `[step, move]` at 120 steps a second: `left`, `right`, `both`, `none` set the tilt; `split`; `gather` / `release` |

Level 2, *Lantern Hollow*, cannot be finished without all of it: a ledge to bump up while
still a single, six berries, a rock passage only small jellies fit, a gate that needs one
jelly of size 6, and a pit to bump across.

The numbers a thing takes:

| kind     | numbers                                                                          |
|----------|----------------------------------------------------------------------------------|
| `spring` | `x`, `width`, `kick` (m/s, 6), `most` (m/s, 11)                                  |
| `wind`   | `x`, `width`, `height`, `force: [x, y]`, `y` (ground), `drag` (1.8)              |
| `thorns` | `x`, `width`, `y` (ground)                                                       |
| `ferry`  | `from: [x, y]`, `to: [x, y]` (left end of the deck), `width`, `travel`, `wait`, `offset` (s) |

`node play.js` adds `"things"` to each line: the kinds in that level.

## Stack

- Plain JavaScript ES modules, no build step, no runtime dependencies.
- Canvas 2D for all drawing; HTML/CSS for the readouts and touch controls.
- Own soft body: a ring of points with springs and gas pressure (no physics library).
- Node's built-in test runner and coverage. Playwright (dev only) for screenshots and video.
- A tiny static server (`server.js`) so modules load over http.

## Layout

    levels/        one JSON file a level, and index.json
    src/music/     the tunes and how they follow the play. No DOM, no sound.
    src/core/      rules of the world. No DOM, no canvas, no clock. Deterministic.
      level.js       solids: ground with pits, rock, gates; nearest surface
      polygon.js     inside, nearest edge, area of an outline
      softbody.js    a blob: ring points, springs, pressure, growth
      contact.js     solids acting on the ring points
      crowd.js       blobs against blobs
      actions.js     eating, splitting, gathering
      things/        the four things in the way, one rule a file
      world.js       the rules: one `step` per fixed tick
      clock.js       real time -> whole fixed steps
      replay.js      plays a recorded walkthrough
      recording.js   writes down a run by hand, in the same format
      name.js        which names the tables take
      progress.js    stars, best times and which levels are open
      session.js     the level being played, by hand or in demo mode
      levels.js      reads the level files
    src/web/       browser only: loop, input, camera, scene, HUD
      storage.js     keeps the record in the browser
      calm.js        less motion: the player's choice, or the device's
      pause.js       paused by the player, or the page hidden
      sound/         audio context, sequencer, instruments, effects
      living/        regions, plants, creatures and the jellies' reactions
      map/           the world map: layout, island and landmarks, level buttons
      board/         the leaderboard: client, name dialog, tables, sending a run
      draw/          backdrops, ground, props, things, blob and face, flag, effects, markers
    server.js      serves the files and the leaderboard
    server/        the API, the judge, the ranking and the file the tables are kept in
    play.js        every walkthrough without a browser
    music.js       every tune described, without a browser
    tests/         node --test
    tools/         capture script for screenshots and video
    docs/demo/     recording and stills of level 1
    docs/split/    recording and stills of level 2: growing, splitting, gathering
    docs/things/   recording of levels 3 to 6, a still of each new thing and one on a phone
    docs/world/    recording of map, level, stars and map again; stills of the map and a late level
    docs/board/    recording of a finish, the name, both tables and a run watched; four stills
    docs/living/   recording of a level of each region and one with less motion; six stills
    docs/music/    notes on the tunes; recording of the controls and pause; three stills

## Rules

- `src/core` never imports from `src/web`.
- The page, the tests, `play.js` and the server all advance the game through `world.step`.
- The rules use only `+ - * /`, `sqrt` and their own `sin`/`cos`, so a walkthrough
  replays identically in every JavaScript engine.
- Units: metres, seconds; x right, y up. A level is data; adding one adds no rules.

## Captures

`npm run capture` starts the server on a free port, drives the real page in Playwright's
Chromium and rewrites `docs/demo/`, `docs/split/`, `docs/things/`, `docs/world/`,
`docs/board/`, `docs/living/` and `docs/music/`: a `demo.webm` and the stills of each. `node tools/capture.js some/dir --stills` takes the stills only, and
`--only=things` just one set.
