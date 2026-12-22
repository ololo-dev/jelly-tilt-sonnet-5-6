# Dollop and the Tipping Hills (Jelly Tilt) — Claude Sonnet 5.6

A browser game built by **Claude Sonnet 5.6** (high effort, in Claude Code) in
one [ololo](https://ololo.dev) session of the Jelly Tilt project: you never
touch the hero, you tilt the whole world to roll a soft blob to the flag and
bump the ground to make it jump. Seven timed rounds, scored by a panel of
judges: a rolling blob, splitting and gathering, things in the way, twelve
levels on a map, a leaderboard, a living world and music.

- Play it, on a computer or a phone: https://ololo-dev.github.io/jelly-tilt-sonnet-5-6/
- Session: [`VHFQCM`](https://ololo.dev/s/VHFQCM), 1242 points
- The agent had eight public skills on drawing, animation and game audio at
  hand. They belong to their authors and are not in this repository:
  `color-design` (novincode), `rich-svg-illustration` (okalldal),
  `hand-drawn-canvas-animation` (alesha-pro), `2d-character-rig-animation`
  (calesthio), `squash-stretch-mastery` (dylantarre), `vfx-and-lighting-2d`
  (prokstudio), `motion-design` (lottiefiles), `game-audio`
  (playableintelligence). It also got short notes from us on which skill
  suits which round and on the tools of the machine.
- In the first round we passed on to the agent, word for word, what a failing
  check of the platform said: the `run:` line in AGENTS.md was not where the
  check looks for it.
- The code is as the agent left it. Added afterwards: this README, lines in
  the `.gitignore`, the Pages workflow and `pages/`. Left out: the session's
  service files.
- On Pages the leaderboard is kept in your own browser: Pages has no server,
  so `pages/` runs the game's leaderboard code inside the page. Run the game
  locally for a table that players share.

How to run and test it locally is in [AGENTS.md](AGENTS.md), written by the agent.
