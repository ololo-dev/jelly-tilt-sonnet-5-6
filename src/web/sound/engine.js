// The audio context: made at the first touch or key, stopped and started with
// the game, with the music and the sounds turned off each by itself.
import { createPlayer } from './player.js';
import { createSfx } from './sfx.js';
import { createSynth } from './synth.js';

// What a browser takes as the player's doing.
const TOUCHES = ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'];
const LEVELS = { music: 0.6, sound: 0.9 };

// `prefs` keeps the choices: on(kind) and set(kind, on), kinds 'music' and 'sound'.
export function createEngine({ Context, prefs, target }) {
  let audio = null; // {ctx, buses, player, sfx}
  let halted = false;

  function build() {
    const ctx = new Context();
    const master = ctx.createDynamicsCompressor();
    master.connect(ctx.destination);
    const buses = Object.fromEntries(Object.keys(LEVELS).map((kind) => {
      const gain = ctx.createGain();
      gain.gain.value = prefs.on(kind) ? LEVELS[kind] : 0;
      gain.connect(master);
      return [kind, gain];
    }));
    const synth = createSynth(ctx);
    return { ctx, buses, player: createPlayer(ctx, buses.music, synth), sfx: createSfx(ctx, buses.sound, synth) };
  }

  // Suspended, the clock of the context stands still, and everything with it.
  const follow = () => (halted ? audio?.ctx.suspend() : audio?.ctx.resume());

  function unlock() {
    if (!Context) return;
    audio ??= build();
    if (!halted && audio.ctx.state !== 'running') follow();
  }
  for (const type of TOUCHES) target.addEventListener(type, unlock, { capture: true, passive: true });

  return {
    // Null until the player has touched the page.
    get audio() {
      return audio;
    },
    on: (kind) => prefs.on(kind),
    toggle(kind) {
      const on = !prefs.on(kind);
      prefs.set(kind, on);
      audio?.buses[kind].gain.setTargetAtTime(on ? LEVELS[kind] : 0, audio.ctx.currentTime, 0.03);
    },
    halt(stop) {
      if (stop === halted) return;
      halted = stop;
      follow();
    },
  };
}
